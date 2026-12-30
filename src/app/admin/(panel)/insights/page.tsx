import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, PageHeader, Pagination, Table, button, formatDate, formatMoney, inputCls } from "@/components/admin/ui";
import { LiveRefresh } from "@/components/admin/live-refresh";
import { requireAdminPage } from "@/server/auth/guard";
import { INSIGHT_SORTS, SEGMENTS, buyerOverview, recentSales, type Segment } from "@/server/admin/customer-insights";
import { DEFAULT_PAGE_SIZE, dateRange, one, pageParam, qs, sizeParam, sortParam } from "@/server/admin/util";
import { presetRange } from "@/server/admin/sales-report";

export const metadata: Metadata = { title: "Customer insights" };
const PERIODS = [["today", "Today"], ["7d", "7 days"], ["30d", "30 days"], ["year", "This year"], ["all", "All time"]] as const;
const num = (n: number) => n.toLocaleString("en-US");
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export default async function InsightsPage({ searchParams }: PageProps<"/admin/insights">) {
  await requireAdminPage("customers.read");
  const sp = await searchParams;
  const range = PERIODS.find(([k]) => k === one(sp.range)) ?? PERIODS[2];
  const segRaw = one(sp.segment);
  const segment = Object.hasOwn(SEGMENTS, segRaw) ? (segRaw as Segment) : null;
  const q = one(sp.q).trim().slice(0, 60);
  const page = pageParam(sp.page);
  const size = sizeParam(sp.size);
  const sort = sortParam(sp, INSIGHT_SORTS, "units");
  const since = dateRange(presetRange(range[0])?.from ?? "", "")?.$gte ?? null;
  const [d, recent] = await Promise.all([buyerOverview({ since, q, segment, sort: sort.mongo, skip: (page - 1) * size, limit: size }), recentSales()]);

  const isDefaultSort = sort.key === "units" && sort.dir === "desc";
  const base = { range: range[0] === "30d" ? "" : range[0], segment: segment ?? "", q, sort: isDefaultSort ? "" : sort.key, dir: isDefaultSort ? "" : sort.dir, size: size === DEFAULT_PAGE_SIZE ? "" : size };
  const url = (o: Record<string, string | number | undefined>) => `/admin/insights?${qs({ ...base, ...o })}`;
  const person = (id: string) => `/admin/insights/${encodeURIComponent(id)}`;
  const most = Math.max(1, ...d.rows.map((b) => b.units));
  const period = range[0] === "all" ? "all time" : range[0] === "today" ? "today" : range[0] === "year" ? "this year" : `last ${range[1]}`;
  const tiles = [
    { label: `Buyers, ${period}`, value: num(d.kpi.buyers), note: `${num(d.kpi.orders)} orders` },
    { label: "Products bought", value: num(d.kpi.units), note: `${num(d.kpi.buyers ? Math.round(d.kpi.units / d.kpi.buyers) : 0)} per buyer` },
    { label: "Average spend per buyer", value: formatMoney(d.kpi.buyers ? Math.round(d.kpi.spent / d.kpi.buyers) : 0), note: `${formatMoney(d.kpi.spent)} in total` },
    { label: "Came back to buy again", value: `${pct(d.kpi.repeat, d.kpi.buyers)}%`, note: `${num(d.kpi.repeat)} of ${num(d.kpi.buyers)} buyers` },
  ];

  return (
    <>
      <PageHeader title="Customer insights" subtitle="Who buys the most, what they like, and who has stopped ordering." actions={<LiveRefresh at={new Date().toISOString()} />} />
      <nav aria-label="Period" className="mb-5 flex flex-wrap gap-2">
        {PERIODS.map(([k, label]) => <Link key={k} href={url({ range: k === "30d" ? "" : k, page: undefined })} aria-current={k === range[0] ? "true" : undefined} className={button(k === range[0] ? "primary" : "secondary", "!py-1.5")}>{label}</Link>)}
      </nav>

      <h2 className="mb-2 text-sm font-semibold">Top buyers, {period}</h2>
      {d.top.length === 0 ? <div className="mb-6 rounded-xl border border-a-border bg-a-surface p-6 text-center text-sm text-a-muted">No orders in this period yet.</div> : (
        <ol className="mb-6 grid gap-4 md:grid-cols-3">
          {d.top.map((b, i) => (
            <li key={b._id}>
              <Link href={person(b._id)} className="flex h-full items-start gap-3 rounded-xl border border-a-border bg-a-surface p-4 transition hover:border-a-accent/60">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-semibold ${i === 0 ? "bg-a-brand text-white" : "bg-a-raised text-a-fg"}`}>{i + 1}</span>
                <span className="min-w-0">
                  <span className="block truncate font-medium">{b.name}</span>
                  <span className="mt-1 block text-2xl font-semibold">{num(b.units)} <span className="text-sm font-normal text-a-muted">{b.units === 1 ? "product" : "products"}</span></span>
                  <span className="mt-1 block text-xs text-a-muted">{formatMoney(b.spent)} in {num(b.orders)} {b.orders === 1 ? "order" : "orders"}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => <div key={t.label} className="rounded-xl border border-a-border bg-a-surface p-4"><p className="text-xs text-a-muted">{t.label}</p><p className="mt-1 text-2xl font-semibold">{t.value}</p><p className="mt-1 text-xs text-a-muted">{t.note}</p></div>)}
      </div>

      <div className="mb-6 grid gap-4 xl:grid-cols-2">
        <Card title="Customer groups, all time">
          <ul className="space-y-1">
            {(Object.keys(SEGMENTS) as Segment[]).map((k) => (
              <li key={k}><Link href={url({ segment: segment === k ? "" : k, page: undefined })} aria-current={segment === k ? "true" : undefined} className={`flex items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm hover:bg-a-raised ${segment === k ? "bg-a-raised" : ""}`}><span><span className="font-medium">{SEGMENTS[k].label}</span><span className="block text-xs text-a-muted">{SEGMENTS[k].hint}</span></span><span className="text-lg font-semibold">{num(d.segments[k])}</span></Link></li>
            ))}
          </ul>
          {d.kpi.buyers > 10 && <p className="mt-3 border-t border-a-border pt-3 text-xs text-a-muted">The top 10 buyers took {pct(d.kpi.top10Units, d.kpi.units)}% of all products, {period}.</p>}
        </Card>
        <Card title="Latest orders">
          {recent.length === 0 ? <p className="py-6 text-center text-sm text-a-muted">No orders yet.</p> : (
            <ul className="divide-y divide-a-border text-sm">
              {recent.map((r) => <li key={r.orderNumber} className="flex items-center justify-between gap-3 py-2"><span className="min-w-0"><Link href={person(r.buyer)} className="font-medium text-a-accent underline">{r.name}</Link><span className="block text-xs text-a-muted">{formatDate(r.placedAt)}</span></span><span className="shrink-0 text-right">{num(r.units)} {r.units === 1 ? "product" : "products"}<span className="block text-xs text-a-muted">{formatMoney(r.total)}</span></span></li>)}
            </ul>
          )}
        </Card>
      </div>

      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-sm font-semibold">{segment ? `${SEGMENTS[segment].label} customers` : "All buyers"} ({num(d.total)}) <span className="font-normal text-a-muted">· numbers for {period}</span></h2>
        <form role="search" className="flex flex-wrap items-center gap-2">
          {Object.entries(base).filter(([k, v]) => v && k !== "q").map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <input name="q" defaultValue={q} placeholder="Name, phone or email" aria-label="Search buyers" className={`${inputCls} !w-56`} />
          <button className={button("secondary")}>Search</button>
          {(q || segment) && <Link href={url({ q: "", segment: "", page: undefined })} className="text-sm text-a-muted underline">Clear</Link>}
        </form>
      </div>
      <Table head={[{ label: "Customer", sort: "name" }, { label: "Products", sort: "units" }, { label: "Spent", sort: "spent" }, { label: "Orders", sort: "orders" }, "Buys most", "Group", { label: "Last order", sort: "last" }]}
        sort={{ key: sort.key, dir: sort.dir }} sortHref={(key, dir) => url({ sort: key, dir: key !== sort.key && key !== "name" ? "desc" : dir, page: undefined })} empty={d.rows.length ? undefined : "No buyers match."}>
        {d.rows.map((b) => (
          <tr key={b._id} className="hover:bg-a-raised/60">
            <td><Link href={person(b._id)} className="font-medium text-a-accent underline">{b.name}</Link>{!b.userId && <> <Badge>guest</Badge></>}<span className="block text-xs text-a-muted">{b.phone}</span></td>
            <td className="min-w-[8rem]"><span className="font-medium">{num(b.units)}</span><span aria-hidden className="mt-1 block h-1.5 rounded-full bg-a-raised"><span className="block h-1.5 rounded-full bg-a-brand" style={{ width: `${(b.units / most) * 100}%` }} /></span></td>
            <td>{formatMoney(b.spent)}</td><td>{num(b.orders)}</td>
            <td className="max-w-[14rem] text-a-muted">{b.favourite ?? "—"}</td>
            <td><Badge tone={SEGMENTS[b.segment].tone}>{SEGMENTS[b.segment].label}</Badge></td>
            <td className="whitespace-nowrap text-a-muted">{formatDate(b.lastAt)}</td>
          </tr>
        ))}
      </Table>
      <Pagination page={page} pages={Math.max(1, Math.ceil(d.total / size))} total={d.total} size={size} href={(p) => url({ page: p })} sizeHref={(n) => url({ size: n === DEFAULT_PAGE_SIZE ? "" : n, page: undefined })} />
      <p className="mt-4 text-xs text-a-muted">Counts paid and cash on delivery orders in US dollars. Cancelled, refunded and refused orders are left out. Free items count as products.</p>
    </>
  );
}
