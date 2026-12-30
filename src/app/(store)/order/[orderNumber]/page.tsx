import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/server/db";
import { Order } from "@/server/models";
import { safeEqual, sha256 } from "@/server/auth/crypto";
import { AutoRefresh } from "./auto-refresh";
import { formatMoney } from "@/lib/currency";
import { addressLines } from "@/lib/countries";
import { isOrderNumber } from "@/lib/order-number";

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };

export default async function OrderPage({ params, searchParams }: PageProps<"/order/[orderNumber]">) {
  const { orderNumber } = await params;
  const t = (await searchParams).t;
  const token = Array.isArray(t) ? t[0] : t;
  type O = { orderNumber: string; status: string; paymentStatus: string; paymentMethod?: string; items: { productName: string; variantLabel: string; quantity: number; freeQuantity?: number; lineTotal: number; offer?: { label: string; savedAmount: number } | null }[]; subtotal: number; shippingTotal: number; grandTotal: number; shippingAddress: { fullName: string; line1: string; line2?: string; landmark?: string; city: string; state?: string; postalCode?: string; country?: string; phone: string }; shippingMethodName: string; placedAt: Date; accessTokenHash?: string; shipments?: { carrier: string; trackingNumber?: string; trackingUrl?: string }[] };
  let order: O | null = null;
  if (isOrderNumber(orderNumber) && token && token.length < 80) {
    await db();
    const o = (await Order.findOne({ orderNumber }, "+accessTokenHash").lean()) as unknown as O | null;
    // Same response for "no such order" and "wrong token": order numbers are sequential, so they must not be an oracle.
    if (o?.accessTokenHash && safeEqual(sha256(token), o.accessTokenHash)) order = o;
  }
  if (!order) {
    return (
      <section className="mx-auto flex w-[90%] max-w-lg flex-col items-center py-24 text-center">
        <h1 className="font-heading text-[30px] text-heading">Order not found</h1>
        <p className="mt-3 text-ink">This link is missing its secure key or has expired. Please use the link from your confirmation, or <Link href="/contact" className="underline">contact us</Link>.</p>
        <Link href="/shop" className="mt-8 rounded-full bg-accent px-10 py-3 text-snow">Back to shop</Link>
      </section>
    );
  }
  const paid = order.paymentStatus === "CAPTURED" || order.paymentStatus.includes("REFUND");
  const due = order.paymentMethod === "COD" && order.paymentStatus === "PENDING" && order.status !== "PENDING"; // cash still to be paid at the door
  const closed = ["CANCELLED", "RETURNED"].includes(order.status);
  const a = order.shippingAddress;
  return (
    <div className="mx-auto w-[92%] max-w-3xl py-10 md:py-14">
      {!paid && order.status === "PENDING" && <AutoRefresh />}
      <div className="rounded-2xl bg-white p-6 shadow-sm md:p-8">
        <p className="text-sm text-heading">Order {order.orderNumber}</p>
        <h1 className="mt-1 font-heading text-[28px] text-ink md:text-[34px]">
          {closed ? `This order was ${order.status.toLowerCase()}` : paid || due ? "Thank you! Your order is confirmed." : "Confirming your order…"}
        </h1>
        <p className="mt-2 text-ink">
          {closed ? (paid ? "Any refund due goes back to you. Contact us if you have a question." : "There is nothing to pay.") : due ? `Please keep ${formatMoney(order.grandTotal)} ready in cash. You pay when your order arrives.` : paid ? `We’re preparing it for ${order.shippingMethodName.toLowerCase()}.` : "This page updates automatically. Please don’t order again."}
        </p>
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {order.items.map((i, k) => <li key={k} className="flex justify-between gap-3 py-3 text-sm"><span>{i.productName} <span className="text-heading">· {i.variantLabel} × {i.quantity}{i.freeQuantity ? ` + ${i.freeQuantity} free` : ""}</span>{i.offer && !!i.freeQuantity && <span className="block text-xs text-[#2e7d32]">{i.offer.label} – you saved {formatMoney(i.offer.savedAmount)}</span>}</span><span className="font-bold">{formatMoney(i.lineTotal)}</span></li>)}
        </ul>
        <dl className="mt-4 space-y-1.5 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatMoney(order.subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Delivery</dt><dd>{order.shippingTotal ? formatMoney(order.shippingTotal) : "Free"}</dd></div>
          <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><dt>{paid ? "Total paid" : due ? "To pay on delivery" : "Total"}</dt><dd>{formatMoney(order.grandTotal)}</dd></div>
        </dl>
        <div className="mt-6 grid gap-6 text-sm text-ink sm:grid-cols-2">
          <div><h2 className="mb-1 font-bold">Delivering to</h2><p>{a.fullName}<br />{addressLines(a).map((l) => <span key={l}>{l}<br /></span>)}{a.phone}</p></div>
          {order.shipments?.[0] && <div><h2 className="mb-1 font-bold">Delivered by</h2><p>{order.shipments[0].carrier} {order.shipments[0].trackingNumber}</p>{order.shipments[0].trackingUrl && <a href={order.shipments[0].trackingUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline">Track your parcel ↗</a>}</div>}
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {(paid || due) && token && <a href={`/api/orders/${order.orderNumber}/invoice?t=${encodeURIComponent(token)}`} className="rounded-full border border-accent px-8 py-3 text-ink hover:bg-surface">Download order confirmation (PDF)</a>}
        <Link href="/shop" className="rounded-full bg-accent px-10 py-3 text-snow">Continue shopping</Link></div>
    </div>
  );
}
