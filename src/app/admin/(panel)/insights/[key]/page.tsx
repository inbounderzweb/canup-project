import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, PageHeader, Table, formatDate, formatMoney } from "@/components/admin/ui";
import { BarList, TrendChart } from "@/components/admin/charts";
import { requireAdminPage } from "@/server/auth/guard";
import { buyerDetail } from "@/server/admin/customer-insights";

export const metadata: Metadata = { title: "Buyer" };
const num = (n: number) => n.toLocaleString("en-US");
const DAY = 86_400_000;
const clock = () => Date.now();

export default async function BuyerPage({ params }: PageProps<"/admin/insights/[key]">) {
  await requireAdminPage("customers.read");
  const raw = (await params).key;
  let key = raw;
  try { key = decodeURIComponent(raw); } catch { /* not encoded */ }
  if (!/^([a-f0-9]{24}|\+?[0-9 -]{6,20})$/.test(key)) notFound();
  const b = await buyerDetail(key);
  if (!b) notFound();
  const idle = Math.floor((clock() - b.lastAt.getTime()) / DAY);
  const gap = b.orders > 1 ? Math.round((b.lastAt.getTime() - b.firstAt.getTime()) / DAY / (b.orders - 1)) : null;
  const tiles = [
    { label: "Products bought", value: num(b.units), note: `in ${num(b.orders)} ${b.orders === 1 ? "order" : "orders"}` },
    { label: "Total spent", value: formatMoney(b.spent), note: `${formatMoney(Math.round(b.spent / b.orders))} per order` },
    { label: "Orders about every", value: gap === null ? "—" : gap === 0 ? "Same day" : `${num(gap)} ${gap === 1 ? "day" : "days"}`, note: gap === null ? "Only one order so far" : `First order ${formatDate(b.firstAt)}` },
    { label: "Last order", value: idle === 0 ? "Within a day" : `${num(idle)} ${idle === 1 ? "day" : "days"} ago`, note: formatDate(b.lastAt) },
  ];
  return (
    <>
      <PageHeader title={b.name} subtitle={[b.phone, b.email].filter(Boolean).join(" · ")} actions={<>{b.userId ? <Link href={`/admin/customers/${b.userId}`} className="text-sm text-a-accent underline">Customer profile</Link> : <Badge>guest, no account</Badge>}<Link href="/admin/insights" className="text-sm text-a-muted underline">All buyers</Link></>} />
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => <div key={t.label} className="rounded-xl border border-a-border bg-a-surface p-4"><p className="text-xs text-a-muted">{t.label}</p><p className="mt-1 text-2xl font-semibold">{t.value}</p><p className="mt-1 text-xs text-a-muted">{t.note}</p></div>)}
      </div>
      <div className="mb-6 grid gap-4 xl:grid-cols-2">
        <Card title="Products they buy"><BarList format={num} rows={b.products.slice(0, 8).map((p) => ({ label: p.name, value: p.units, note: formatMoney(p.spent) }))} />{b.products.length > 8 && <p className="mt-3 text-xs text-a-muted">and {b.products.length - 8} more products</p>}</Card>
        <Card title="Products bought per month, last 12 months"><TrendChart kind="bar" label="Products bought per month" data={b.months.map((m) => ({ label: m.label, value: m.units }))} format={num} /></Card>
      </div>
      <h2 className="mb-2 text-sm font-semibold">Orders{b.orders > b.recent.length ? `, latest ${b.recent.length} of ${num(b.orders)}` : ""}</h2>
      <Table head={["Order", "Status", "Products", "Total", "Placed"]}>
        {b.recent.map((o) => <tr key={o.orderNumber}><td><Link href={`/admin/orders/${o.orderNumber}`} className="font-medium text-a-accent underline">{o.orderNumber}</Link></td><td><Badge>{o.status.toLowerCase().replace(/_/g, " ")}</Badge></td><td>{num(o.units)}</td><td>{formatMoney(o.total)}</td><td className="whitespace-nowrap text-a-muted">{formatDate(o.placedAt)}</td></tr>)}
      </Table>
    </>
  );
}
