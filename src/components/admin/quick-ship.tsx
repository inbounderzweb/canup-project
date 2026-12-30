"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { markCodCollected, updateOrderStatus, type OrderResult } from "@/app/actions/admin/orders";
import { Busy } from "@/components/loading/brand-loader";
import { button, inputCls } from "./ui";

const small = "!px-2.5 !py-1.5 text-xs";

/** The usual next step for one order on the Shipments board. Everything else is on the order page. */
export function QuickShip({ orderNumber, status, codDue, courier, tracking }: { orderNumber: string; status: string; codDue: string | null; courier: string; tracking: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [f, setF] = useState({ carrier: courier, trackingNumber: tracking, trackingUrl: "" });
  const run = (fn: () => Promise<OrderResult>) => start(async () => {
    const r = await fn().catch((): OrderResult => ({ ok: false, error: "We couldn't reach the server. Try again." }));
    setError(r.ok ? "" : r.error);
    if (r.ok) router.refresh();
  });
  const move = (to: string, extra: Record<string, unknown> = {}) => run(() => updateOrderStatus({ orderNumber, to, ...extra }));
  const act = (text: string, onClick: () => void, kind: "primary" | "secondary" = "primary") => <button type="button" className={button(kind, small)} disabled={pending} onClick={onClick}>{text}</button>;
  const delivered = codDue
    ? <>{act(`Delivered, ${codDue} received`, () => move("DELIVERED", { cashReceived: true }))}{act("Delivered, cash later", () => move("DELIVERED"), "secondary")}</>
    : act("Delivered", () => move("DELIVERED"));

  return (
    <div className="space-y-2">
      {status === "PACKED" ? (
        <form className="space-y-1.5" onSubmit={(e) => { e.preventDefault(); move("SHIPPED", f); }}>
          <input maxLength={60} placeholder="Delivered by (blank = our own delivery)" aria-label={`Delivered by, for ${orderNumber}`} className={`${inputCls} !py-1.5`} value={f.carrier} onChange={(e) => setF({ ...f, carrier: e.target.value })} />
          <input maxLength={80} placeholder="Tracking number (optional)" aria-label={`Tracking number for ${orderNumber}`} className={`${inputCls} !py-1.5`} value={f.trackingNumber} onChange={(e) => setF({ ...f, trackingNumber: e.target.value })} />
          <input type="url" maxLength={300} placeholder="Tracking link (optional)" aria-label={`Tracking link for ${orderNumber}`} className={`${inputCls} !py-1.5`} value={f.trackingUrl} onChange={(e) => setF({ ...f, trackingUrl: e.target.value })} />
          <button className={button("primary", small)} disabled={pending}>Mark shipped</button>
        </form>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {status === "CONFIRMED" && act("Start processing", () => move("PROCESSING"))}
          {status === "PROCESSING" && act("Mark packed", () => move("PACKED"))}
          {(status === "SHIPPED" || status === "DELIVERY_FAILED") && act(status === "SHIPPED" ? "Out for delivery" : "Try again", () => move("OUT_FOR_DELIVERY"), status === "SHIPPED" ? "secondary" : "primary")}
          {["SHIPPED", "OUT_FOR_DELIVERY"].includes(status) && <>{delivered}{act("Delivery failed", () => move("DELIVERY_FAILED"), "secondary")}</>}
          {status === "DELIVERY_FAILED" && <Link href={`/admin/orders/${orderNumber}`} className={button("secondary", small)}>Returned or other</Link>}
          {status === "DELIVERED" && codDue && act(`${codDue} received`, () => run(() => markCodCollected(orderNumber)))}
        </div>
      )}
      {pending && <span className="text-xs text-a-muted"><Busy>Saving…</Busy></span>}
      {error && <p role="alert" className="text-xs text-a-danger">{error}</p>}
    </div>
  );
}
