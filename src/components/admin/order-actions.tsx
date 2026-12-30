"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { markCodCollected, postOrderUpdate, refundOrder, updateOrderStatus, type OrderResult } from "@/app/actions/admin/orders";
import { Card, Field, Notice, button, inputCls } from "./ui";
import { Busy } from "@/components/loading/brand-loader";

const EMPTY_SHIP = { carrier: "", trackingNumber: "", trackingUrl: "", note: "", description: "", estimatedDeliveryDate: "" };
const EMPTY_UPDATE = { carrier: "", trackingNumber: "", trackingUrl: "", estimatedDeliveryDate: "", description: "" };
const label = (s: string) => s.toLowerCase().replace(/_/g, " ");

export function OrderActions({ orderNumber, next, canWrite, codDue, delivered, refundable }: { orderNumber: string; next: string[]; canWrite: boolean; codDue: string | null; delivered: boolean; refundable: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [res, setRes] = useState<OrderResult | null>(null);
  const fallback = next.find((n) => n !== "CANCELLED") ?? next[0] ?? "";
  const [picked, setTo] = useState(fallback);
  // `next` changes when router.refresh() brings the new status; a pick that is no longer allowed falls back to the new default.
  const to = next.includes(picked) ? picked : fallback;
  const [ship, setShip] = useState(EMPTY_SHIP);
  const [cashReceived, setCash] = useState(true);
  const [restock, setRestock] = useState(true);
  const [upd, setUpd] = useState(EMPTY_UPDATE);
  const [refund, setRefund] = useState({ amount: "", reason: "" });
  const run = (fn: () => Promise<OrderResult>) => start(async () => { const r = await fn(); setRes(r); if (r.ok) router.refresh(); });

  return (
    <div className="space-y-5">
      {res && <Notice tone={res.ok ? "ok" : "danger"}>{res.ok ? res.message ?? "Updated." : res.error}</Notice>}
      {canWrite && codDue && delivered && (
        <Card title="Cash on delivery">
          <p className="mb-3 text-sm">{codDue} is still to be recorded for this delivered order.</p>
          <button type="button" className={button("primary")} disabled={pending} onClick={() => run(() => markCodCollected(orderNumber))}>{pending ? <Busy>Saving…</Busy> : "Mark cash received"}</button>
        </Card>
      )}
      {refundable > 0 && (
        <Card title="Record a refund">
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!confirm(`Record that $${refund.amount} was returned to the customer?`)) return; run(async () => { const r = await refundOrder({ orderNumber, ...refund }); if (r.ok) setRefund({ amount: "", reason: "" }); return r; }); }}>
            <p className="text-xs opacity-70">Give the money back yourself first (cash or bank transfer), then record it here. Up to ${(refundable / 100).toFixed(2)}.</p>
            <Field label="Amount ($)" htmlFor="ramt"><input id="ramt" type="number" min="0.01" max={refundable / 100} step="0.01" required className={inputCls} value={refund.amount} onChange={(e) => setRefund({ ...refund, amount: e.target.value })} /></Field>
            <Field label="Reason" htmlFor="rwhy" hint="Visible to staff only"><input id="rwhy" required minLength={3} maxLength={200} className={inputCls} value={refund.reason} onChange={(e) => setRefund({ ...refund, reason: e.target.value })} /></Field>
            <button className={button("danger")} disabled={pending}>{pending ? <Busy>Saving…</Busy> : "Record refund"}</button>
          </form>
        </Card>
      )}
      {canWrite && next.length > 0 && (
        <Card title="Update status">
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (to === "CANCELLED" && !confirm("Cancel this order and return its stock?")) return; run(async () => { const r = await updateOrderStatus({ orderNumber, to, ...ship, cashReceived: !!codDue && cashReceived, restock }); if (r.ok) setShip(EMPTY_SHIP); return r; }); }}>
            <Field label="Move to" htmlFor="to"><select id="to" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)}>{next.map((n) => <option key={n} value={n}>{label(n)}</option>)}</select></Field>
            {to === "SHIPPED" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Delivered by" htmlFor="carrier" hint="Person or company. Blank = our own delivery"><input id="carrier" className={inputCls} value={ship.carrier} onChange={(e) => setShip({ ...ship, carrier: e.target.value })} /></Field>
                <Field label="Tracking number" htmlFor="trk" hint="Optional"><input id="trk" className={inputCls} value={ship.trackingNumber} onChange={(e) => setShip({ ...ship, trackingNumber: e.target.value })} /></Field>
                <Field label="Tracking link" htmlFor="turl" hint="Optional. The customer can open it"><input id="turl" type="url" placeholder="https://" className={inputCls} value={ship.trackingUrl} onChange={(e) => setShip({ ...ship, trackingUrl: e.target.value })} /></Field>
                <Field label="Estimated delivery date" htmlFor="eta" hint="Optional. Shown to the customer"><input id="eta" type="date" className={inputCls} value={ship.estimatedDeliveryDate} onChange={(e) => setShip({ ...ship, estimatedDeliveryDate: e.target.value })} /></Field>
              </div>
            )}
            {to === "DELIVERED" && codDue && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cashReceived} onChange={(e) => setCash(e.target.checked)} /> Cash received ({codDue})</label>}
            {to === "RETURNED" && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} /> Items are back and can be sold again</label>}
            <Field label="Message to customer" htmlFor="desc" hint="Shown in their order timeline"><input id="desc" className={inputCls} maxLength={500} value={ship.description} onChange={(e) => setShip({ ...ship, description: e.target.value })} /></Field>
            <Field label="Note" htmlFor="note" hint="Visible to staff only"><input id="note" className={inputCls} maxLength={300} value={ship.note} onChange={(e) => setShip({ ...ship, note: e.target.value })} /></Field>
            <button className={button(to === "CANCELLED" ? "danger" : "primary")} disabled={pending}>{pending ? <Busy>Saving…</Busy> : "Update"}</button>
          </form>
        </Card>
      )}
      {canWrite && (
        <Card title="Delivery update">
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await postOrderUpdate({ orderNumber, ...upd }); if (r.ok) setUpd(EMPTY_UPDATE); return r; }); }}>
            <p className="text-xs opacity-70">Post a message and/or delivery details without changing the status. The customer sees this on their order.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Delivered by" htmlFor="ucar"><input id="ucar" className={inputCls} value={upd.carrier} onChange={(e) => setUpd({ ...upd, carrier: e.target.value })} /></Field>
              <Field label="Tracking number" htmlFor="utrk"><input id="utrk" className={inputCls} value={upd.trackingNumber} onChange={(e) => setUpd({ ...upd, trackingNumber: e.target.value })} /></Field>
              <Field label="Tracking link" htmlFor="uturl"><input id="uturl" type="url" placeholder="https://" className={inputCls} value={upd.trackingUrl} onChange={(e) => setUpd({ ...upd, trackingUrl: e.target.value })} /></Field>
              <Field label="Estimated delivery date" htmlFor="ueta"><input id="ueta" type="date" className={inputCls} value={upd.estimatedDeliveryDate} onChange={(e) => setUpd({ ...upd, estimatedDeliveryDate: e.target.value })} /></Field>
            </div>
            <Field label="Message" htmlFor="udesc"><input id="udesc" className={inputCls} maxLength={500} value={upd.description} onChange={(e) => setUpd({ ...upd, description: e.target.value })} /></Field>
            <button className={button("primary")} disabled={pending}>{pending ? <Busy>Saving…</Busy> : "Post update"}</button>
          </form>
        </Card>
      )}
    </div>
  );
}
