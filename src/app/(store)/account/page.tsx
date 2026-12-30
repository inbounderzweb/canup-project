import type { Metadata } from "next";
import Link from "next/link";
import { requireCustomerPage } from "@/server/auth/customer-session";
import { dashboardStats } from "@/server/customer/orders";
import { getProfile } from "@/server/customer/profile";
import { listAddresses } from "@/server/customer/addresses";
import { Card, Empty, OrderCard } from "@/components/account/ui";
import { fmtDate } from "@/lib/format";
import { addressLines } from "@/lib/countries";

export const metadata: Metadata = { title: "My Account", robots: { index: false } };

export default async function AccountHome() {
  const me = await requireCustomerPage("/account");
  const [stats, profile, addresses] = await Promise.all([dashboardStats(me.id), getProfile(me.id), listAddresses(me.id)]);
  const cards = [["Total orders", stats.total], ["Active", stats.active], ["Delivered", stats.delivered], ["Cancelled", stats.cancelled]] as const;
  const pct = profile?.completion.percent ?? 0;
  return (
    <div className="space-y-5">
      <h1 className="font-heading text-[28px] text-heading">Hello{me.name ? `, ${me.name.split(" ")[0]}` : ""}</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {cards.map(([l, n]) => <div key={l} className="rounded-2xl border border-line bg-surface p-4"><p className="font-heading text-3xl text-heading">{n}</p><p className="text-sm text-ink">{l}</p></div>)}
      </div>
      {pct < 100 && (
        <Card title="Complete your profile">
          <div className="h-2 overflow-hidden rounded-full bg-surface"><div className="h-full bg-navy" style={{ width: `${pct}%` }} /></div>
          <p className="mt-2 text-sm text-ink">{pct}% complete. Still missing: {profile?.completion.missing.join(", ")}. <Link href="/account/profile" className="underline">Update profile</Link></p>
        </Card>
      )}
      <Card title="Recent orders" action={stats.total > 0 ? <Link href="/account/orders" className="text-sm text-heading underline">View all</Link> : undefined}>
        {stats.recent.length ? <div className="space-y-2">{stats.recent.map((o) => <OrderCard key={o.orderNumber} o={o} />)}</div> : <Empty title="No orders yet" text="When you place an order it will appear here with live tracking." href="/shop" cta="Start shopping" />}
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Recent activity">
          {stats.activities.length ? <ul className="space-y-3">{stats.activities.map((a, i) => <li key={i} className="text-sm text-ink"><Link href={`/account/orders/${a.orderNumber}`} className="font-semibold underline">{a.orderNumber}</Link>: {a.label}{a.description ? ` — ${a.description}` : ""}<span className="block text-xs text-body">{fmtDate(a.at, true)}</span></li>)}</ul> : <p className="text-sm text-body">Nothing yet.</p>}
        </Card>
        <Card title="Saved addresses" action={<Link href="/account/addresses" className="text-sm text-heading underline">Manage</Link>}>
          {addresses.length ? <ul className="space-y-2">{addresses.slice(0, 2).map((a) => <li key={a.id} className="text-sm text-ink"><b>{a.fullName}</b>{a.isDefault && <span className="ml-2 rounded-full bg-surface px-2 py-0.5 text-xs">Default</span>}<br />{addressLines({ ...a, line2: "", landmark: "" }).join(", ")}</li>)}</ul> : <p className="text-sm text-body">No saved addresses. Add one to check out faster.</p>}
        </Card>
      </div>
      <Card title="Quick links">
        <div className="flex flex-wrap gap-2">{[["/account/orders", "Track an order"], ["/account/wishlist", "My wishlist"], ["/account/addresses", "Addresses"], ["/account/settings", "Settings"], ["/shop", "Continue shopping"]].map(([h, l]) => <Link key={h} href={h} className="rounded-full border border-line px-4 py-2 text-sm text-ink hover:bg-surface">{l}</Link>)}</div>
      </Card>
    </div>
  );
}
