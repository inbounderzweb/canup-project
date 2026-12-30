import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import StoreImage from "@/components/store/store-image";
import { requireCustomerPage } from "@/server/auth/customer-session";
import { getOrder } from "@/server/customer/orders";
import { Card, StatusBadge, btnGhost } from "@/components/account/ui";
import { fmtDate } from "@/lib/format";
import { OrderTracker } from "@/components/account/order-tracker";
import { ReorderButton } from "@/components/account/reorder-button";
import { formatMoney } from "@/lib/currency";

export const metadata: Metadata = { title: "Order details", robots: { index: false } };

export default async function OrderDetail({ params }: PageProps<"/account/orders/[orderNumber]">) {
  const { orderNumber } = await params;
  const me = await requireCustomerPage(`/account/orders/${orderNumber}`);
  const o = await getOrder(me.id, orderNumber);
  if (!o) notFound(); // someone else's order and a missing one look the same
  const paid = ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"].includes(o.payment.status);
  return (
    <div className="space-y-5">
      <Link href="/account/orders" className="text-sm text-heading underline">← All orders</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="font-heading text-[26px] text-heading">{o.orderNumber}</h1><p className="text-sm text-body">Placed {fmtDate(o.placedAt, true)}</p></div>
        <StatusBadge status={o.status} label={o.statusLabel} />
      </div>
      <OrderTracker orderNumber={o.orderNumber} initial={{ timeline: o.timeline, events: o.events, shipment: o.shipment, status: o.status, statusLabel: o.statusLabel, cancelReason: o.cancelReason }} />
      <Card title="Items">
        <ul className="divide-y divide-line">
          {o.items.map((i, n) => (
            <li key={`${i.variantId}-${n}`} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-surface">{i.image && <StoreImage src={i.image} alt={i.name} fill sizes="64px" className="object-cover" />}</div>
              <div className="min-w-0 flex-1 text-sm text-ink"><p className="font-semibold">{i.name}</p><p className="text-body">{i.variant} · Qty {i.qty}{i.free ? ` + ${i.free} free` : ""} × {formatMoney(i.unit)}</p></div>
              <p className="font-semibold text-ink">{formatMoney(i.total)}</p>
            </li>
          ))}
        </ul>
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Payment summary">
          <dl className="space-y-1.5 text-sm text-ink">
            <Row l="Subtotal" v={formatMoney(o.subtotal)} />
            {o.discount > 0 && <Row l={`Discount${o.coupon ? ` (${o.coupon})` : ""}`} v={`− ${formatMoney(o.discount)}`} />}
            <Row l={`Shipping (${o.shippingMethod})`} v={o.shipping ? formatMoney(o.shipping) : "Free"} />
            {o.packing > 0 && <Row l="Packing" v={formatMoney(o.packing)} />}
            {o.tax > 0 && <Row l="Tax" v={formatMoney(o.tax)} />}
            <Row l={paid ? "Total paid" : o.payment.due ? "To pay on delivery" : "Total"} v={formatMoney(o.total)} bold />
          </dl>
          <dl className="mt-4 space-y-1.5 border-t border-line pt-3 text-sm text-ink">
            <Row l="Payment status" v={o.payment.label} />
            {o.payment.method && <Row l="Method" v={`${o.payment.method === "cod" ? "Cash on delivery" : o.payment.method}${o.payment.methodDetail ? ` · ${o.payment.methodDetail}` : ""}`} />}
            {o.payment.transactionId && <Row l="Transaction ID" v={o.payment.transactionId} />}
          </dl>
        </Card>
        <Card title="Delivery address">
          <address className="text-sm not-italic text-ink"><b>{o.address.name}</b><br />{o.address.lines.map((l) => <span key={l}>{l}<br /></span>)}{o.address.phone}</address>
        </Card>
      </div>
      <div className="flex flex-wrap gap-2">
        {(paid || o.payment.due) && <a href={`/api/account/orders/${o.orderNumber}/invoice`} className={btnGhost}>Download invoice (PDF)</a>}
        <ReorderButton orderNumber={o.orderNumber} />
      </div>
    </div>
  );
}
const Row = ({ l, v, bold }: { l: string; v: string; bold?: boolean }) => <div className={`flex justify-between gap-4 ${bold ? "border-t border-line pt-2 font-semibold" : ""}`}><dt>{l}</dt><dd className="text-right">{v}</dd></div>;
