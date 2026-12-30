import type { Metadata } from "next";
import Link from "next/link";
import { Badge, PageHeader, Pagination, Table, button, formatDate, formatMoney, inputCls } from "@/components/admin/ui";
import { QuickShip } from "@/components/admin/quick-ship";
import { requireAdminPage } from "@/server/auth/guard";
import { db } from "@/server/db";
import { Order } from "@/server/models";
import { COD_DUE } from "@/server/commerce/sales";
import { escapeRe } from "@/server/admin/products";
import { one, pageParam, qs } from "@/server/admin/util";
import { addressLines } from "@/lib/countries";

export const metadata: Metadata = { title: "Shipments" };

// Work still to do, in the order staff do it.
const STAGES = [
  { key: "pack", label: "To pack", match: { status: { $in: ["CONFIRMED", "PROCESSING"] } }, empty: "Nothing to pack." },
  { key: "ship", label: "Ready to ship", match: { status: "PACKED" }, empty: "Nothing is waiting to be shipped." },
  { key: "way", label: "On the way", match: { status: { $in: ["SHIPPED", "OUT_FOR_DELIVERY"] } }, empty: "No parcels are on the way." },
  { key: "failed", label: "Delivery failed", match: { status: "DELIVERY_FAILED" }, empty: "No failed deliveries." },
  { key: "cash", label: "Cash to collect", match: { status: "DELIVERED", ...COD_DUE }, empty: "All cash is collected." },
] as const;
const SIZE = 25;

export default async function ShipmentsPage({ searchParams }: PageProps<"/admin/shipments">) {
  const admin = await requireAdminPage("orders.read");
  const canWrite = admin.permissions.has("orders.write");
  const sp = await searchParams;
  const stage = STAGES.find((s) => s.key === one(sp.stage)) ?? STAGES[0];
  const q = one(sp.q).trim().slice(0, 60);
  const page = pageParam(sp.page);
  await db();
  const re = q ? new RegExp(escapeRe(q), "i") : null;
  const search = re ? { $and: [{ $or: [{ orderNumber: re }, { "contact.name": re }, { "contact.phone": re }, { "shipments.trackingNumber": re }] }] } : {};
  const where = (s: (typeof STAGES)[number]) => ({ ...s.match, ...search }) as Record<string, unknown>;
  type O = { orderNumber: string; status: string; paymentStatus: string; paymentMethod?: string; grandTotal: number; placedAt: Date; contact: { name: string; phone: string }; shippingAddress: { city?: string; state?: string; postalCode?: string; country?: string }; items: { quantity: number; freeQuantity: number }[]; shipments: { carrier: string; trackingNumber?: string; trackingUrl?: string; shippedAt?: Date; estimatedDeliveryDate?: Date }[] };
  const [counts, rows] = await Promise.all([
    Promise.all(STAGES.map((s) => Order.countDocuments(where(s)))),
    // Oldest first: the customer who has waited longest is on top.
    Order.find(where(stage), "orderNumber status paymentStatus paymentMethod grandTotal placedAt contact shippingAddress items shipments").sort({ placedAt: 1, _id: 1 }).skip((page - 1) * SIZE).limit(SIZE).lean() as unknown as Promise<O[]>,
  ]);
  const total = counts[STAGES.indexOf(stage)];
  const href = (o: Record<string, string | number | undefined>) => `/admin/shipments?${qs({ stage: stage.key, q, ...o })}`;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <PageHeader title="Shipments" subtitle="Move each order to its next step. The customer is notified at every step." />
      <nav aria-label="Stage" className="mb-4 flex flex-wrap gap-2">
        {STAGES.map((s, i) => <Link key={s.key} href={href({ stage: s.key })} aria-current={s === stage ? "page" : undefined} className={button(s === stage ? "primary" : "secondary")}>{s.label} <span className="opacity-75">{counts[i]}</span></Link>)}
      </nav>
      <form role="search" className="mb-4 flex flex-wrap gap-2">
        <input type="hidden" name="stage" value={stage.key} />
        <input name="q" defaultValue={q} placeholder="Order no., name, phone or tracking number" aria-label="Search shipments" className={`${inputCls} max-w-xs`} />
        <button className={button("secondary")}>Search</button>
        {q && <Link href={href({ q: "" })} className="px-2 py-2 text-sm text-a-muted underline">Clear</Link>}
      </form>
      <Table head={["Order", "Customer", "Deliver to", "Payment", "Delivered by", "Next step"]} empty={rows.length ? undefined : q ? "No orders match." : stage.empty}>
        {rows.map((o) => {
          const sh = o.shipments[0];
          const due = o.paymentMethod === "COD" && o.paymentStatus === "PENDING";
          const eta = sh?.estimatedDeliveryDate?.toISOString().slice(0, 10);
          const units = o.items.reduce((n, i) => n + i.quantity + i.freeQuantity, 0);
          return (
            <tr key={o.orderNumber} className="align-top">
              <td><Link href={`/admin/orders/${o.orderNumber}`} className="font-medium text-a-accent underline">{o.orderNumber}</Link><span className="block text-xs text-a-muted">{formatDate(o.placedAt)}</span><Badge>{o.status.toLowerCase().replace(/_/g, " ")}</Badge></td>
              <td>{o.contact.name}<span className="block text-xs text-a-muted">{o.contact.phone}</span></td>
              <td>{o.shippingAddress.city}<span className="block text-xs text-a-muted">{addressLines({ ...o.shippingAddress, city: "" }).join(", ")}</span></td>
              <td>{formatMoney(o.grandTotal)}<span className="block text-xs text-a-muted">{units.toLocaleString("en-US")} {units === 1 ? "unit" : "units"}</span>{due ? <Badge tone="warn">collect cash</Badge> : <Badge tone="ok">paid</Badge>}</td>
              <td>{sh ? <>{sh.carrier}{sh.trackingNumber && <span className="block font-mono text-xs text-a-muted">{sh.trackingNumber}</span>}{sh.trackingUrl && <a href={sh.trackingUrl} target="_blank" rel="noopener noreferrer" className="block text-xs text-a-accent underline">Open tracking link</a>}{eta && stage.key === "way" && (eta < today ? <Badge tone="danger">late, expected {eta}</Badge> : <span className="block text-xs text-a-muted">expected {eta}</span>)}</> : <span className="text-a-muted">—</span>}</td>
              <td className="min-w-[15rem]">{canWrite ? <QuickShip key={o.status} orderNumber={o.orderNumber} status={o.status} codDue={due ? formatMoney(o.grandTotal) : null} courier={sh?.carrier ? sh.carrier : ""} tracking={sh?.trackingNumber ?? ""} /> : <span className="text-xs text-a-muted">View only</span>}</td>
            </tr>
          );
        })}
      </Table>
      <Pagination page={page} pages={Math.max(1, Math.ceil(total / SIZE))} href={(p) => href({ page: p })} />
    </>
  );
}
