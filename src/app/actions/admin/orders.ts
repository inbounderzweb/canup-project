"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";
import { db } from "@/server/db";
import { Order, Payment, Refund } from "@/server/models";
import { ForbiddenError, requireAdmin } from "@/server/auth/guard";
import { audit } from "@/server/admin/audit";
import { cancelOrder, collectCod, restockReturned, voidCodPayment } from "@/server/commerce/orders";
import { allowedNext } from "@/server/commerce/order-flow";
import { queueOrderNotification, retryNotification, type OrderEvent } from "@/server/notify/order-notify";
import { ORDER_NUMBER_RE as numberRe } from "@/lib/order-number";
import { OWN_DELIVERY, SHIPMENT_STATUS_FOR_ORDER } from "@/lib/shipment-tracking";
import { formatMoneyExact } from "@/lib/currency";

export type OrderResult = { ok: true; message?: string } | { ok: false; error: string };

const statusInput = z.object({
  orderNumber: z.string().regex(numberRe),
  to: z.enum(["PROCESSING", "PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "DELIVERY_FAILED", "RETURNED", "CANCELLED"]),
  cashReceived: z.boolean().optional(), // COD, with DELIVERED: the money is already in
  restock: z.boolean().optional(), // with RETURNED: the goods can be sold again
  carrier: z.string().trim().max(60).optional(),
  trackingNumber: z.string().trim().max(80).optional(),
  trackingUrl: z.string().trim().max(300).refine((u) => u === "" || /^https?:\/\//i.test(u), "Tracking link must start with http(s)://").optional(),
  note: z.string().trim().max(300).optional(), // internal, never shown to the customer
  description: z.string().trim().max(500).optional(), // shown to the customer in the tracking timeline
  estimatedDeliveryDate: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).optional(), // only when staff provide one
});

function failure(e: unknown): OrderResult {
  if (e instanceof ForbiddenError || e instanceof Response) return { ok: false, error: "You do not have permission to do that." };
  console.error("order action", e instanceof Error ? e.message : e);
  return { ok: false, error: "Something went wrong. Try again." };
}

export async function updateOrderStatus(raw: unknown): Promise<OrderResult> {
  try {
    const admin = await requireAdmin("orders.write");
    const p = statusInput.safeParse(raw);
    if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Invalid request." };
    const v = p.data;
    await db();
    const o = (await Order.findOne({ orderNumber: v.orderNumber }, "status paymentStatus paymentMethod shipments").lean()) as unknown as { _id: Types.ObjectId; status: string; paymentStatus: string; paymentMethod?: string; shipments?: { shippedAt?: Date }[] } | null;
    if (!o) return { ok: false, error: "Order not found." };
    const cod = o.paymentMethod === "COD";
    if (!allowedNext(o.status).includes(v.to)) return { ok: false, error: `An order that is ${o.status.toLowerCase().replace(/_/g, " ")} can't move to ${v.to.toLowerCase().replace(/_/g, " ")}.` };
    if (v.to !== "CANCELLED" && o.paymentStatus !== "CAPTURED" && !cod) return { ok: false, error: "The order hasn't been paid yet." };

    if (v.to === "CANCELLED") {
      const done = await cancelOrder(o._id, v.note || "Cancelled by staff", { type: "ADMIN", userId: admin.id });
      if (!done) return { ok: false, error: "The order was already cancelled." };
      await audit(admin, "order.cancel", "Order", v.orderNumber, { before: { status: o.status } });
      queueOrderNotification(o._id, "CANCELLED", o.status);
      revalidatePath("/admin/orders");
      revalidatePath(`/admin/orders/${v.orderNumber}`);
      return { ok: true, message: o.paymentStatus === "CAPTURED" ? "Order cancelled and stock returned. Remember to refund the customer." : "Order cancelled." };
    }

    const now = new Date();
    let shipment: Record<string, unknown> | null = null;
    // Delivery details posted before dispatch already made a shipment: complete that one instead of adding a second.
    const reuse = v.to === "SHIPPED" && !!o.shipments?.length && !o.shipments[0].shippedAt;
    if (v.to === "SHIPPED") {
      shipment = { carrier: v.carrier || (reuse ? undefined : OWN_DELIVERY), // left blank: keep the name already on it
        trackingNumber: v.trackingNumber || undefined, trackingUrl: v.trackingUrl || undefined, status: "SHIPPED", shippedAt: now, estimatedDeliveryDate: v.estimatedDeliveryDate ? new Date(`${v.estimatedDeliveryDate}T00:00:00Z`) : undefined };
    }
    const r = await Order.updateOne(
      { _id: o._id, status: o.status as never }, // guard against two staff acting at once
      {
        $set: { status: v.to, ...(v.to === "DELIVERED" ? { deliveredAt: now } : {}), ...(reuse ? Object.fromEntries(Object.entries(shipment!).filter(([, x]) => x !== undefined).map(([k, x]) => [`shipments.0.${k}`, x])) : {}) },
        $push: {
          statusHistory: { from: o.status, to: v.to, note: v.note || undefined, description: v.description || undefined, actorType: "ADMIN", actorUserId: admin.id },
          ...(shipment && !reuse ? { shipments: shipment } : {}),
        },
      } as never,
    );
    if (!r.modifiedCount) return { ok: false, error: "The order changed while you were editing. Reload and try again." };
    const shipStatus = SHIPMENT_STATUS_FOR_ORDER[v.to];
    if (shipStatus) {
      await Order.updateOne({ _id: o._id, "shipments.0": { $exists: true } }, { $set: { "shipments.$[].status": shipStatus, ...(v.to === "DELIVERED" ? { "shipments.$[].deliveredAt": now } : {}) } } as never);
    }
    let message: string | undefined;
    if (v.to === "DELIVERED" && cod) message = v.cashReceived && (await collectCod(v.orderNumber, admin.id)) ? "Delivered and cash recorded." : "Delivered. Record the cash once you receive it.";
    if (v.to === "RETURNED") {
      if (cod) await voidCodPayment(o._id);
      const restocked = v.restock ? await restockReturned(o._id) : false;
      message = `Marked as returned.${restocked ? " Items are back in stock." : ""}${o.paymentStatus === "CAPTURED" ? " Remember to refund the customer." : ""}`;
    }
    await audit(admin, "order.status", "Order", v.orderNumber, { before: { status: o.status }, after: { status: v.to, ...(v.to === "DELIVERED" && cod ? { cashReceived: !!v.cashReceived } : {}), ...(v.to === "RETURNED" ? { restock: !!v.restock } : {}) } });
    queueOrderNotification(o._id, v.to as OrderEvent, o.status);
    revalidatePath("/admin/orders");
    revalidatePath("/admin/shipments");
    revalidatePath(`/admin/orders/${v.orderNumber}`);
    return { ok: true, message };
  } catch (e) { return failure(e); }
}

/** Cash on delivery: staff confirm the money for a delivered order has arrived. */
export async function markCodCollected(orderNumber: unknown): Promise<OrderResult> {
  try {
    const admin = await requireAdmin("orders.write");
    if (typeof orderNumber !== "string" || !numberRe.test(orderNumber)) return { ok: false, error: "Invalid request." };
    if (!(await collectCod(orderNumber, admin.id))) return { ok: false, error: "There is no cash to collect for this order. It must be a delivered cash on delivery order." };
    await audit(admin, "order.cod.collected", "Order", orderNumber, { after: { paymentStatus: "CAPTURED" } });
    revalidatePath("/admin/orders");
    revalidatePath("/admin/shipments");
    revalidatePath(`/admin/orders/${orderNumber}`);
    return { ok: true, message: "Cash recorded. The order is paid." };
  } catch (e) { return failure(e); }
}

const updateInput = z.object({
  orderNumber: z.string().regex(numberRe),
  carrier: z.string().trim().max(60).optional(),
  trackingNumber: z.string().trim().max(80).optional(),
  trackingUrl: z.string().trim().max(300).refine((u) => u === "" || /^https?:\/\//i.test(u), "Tracking link must start with http(s)://").optional(),
  estimatedDeliveryDate: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).optional(),
  description: z.string().trim().max(500).optional(),
});

/** Adds a customer-visible delivery update and/or delivery details without changing the order status. */
export async function postOrderUpdate(raw: unknown): Promise<OrderResult> {
  try {
    const admin = await requireAdmin("orders.write");
    const p = updateInput.safeParse(raw);
    if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Invalid request." };
    const v = p.data;
    if (!v.description && !v.carrier && !v.trackingNumber && !v.trackingUrl && !v.estimatedDeliveryDate) return { ok: false, error: "Nothing to update." };
    await db();
    const o = (await Order.findOne({ orderNumber: v.orderNumber }, "status shipments").lean()) as unknown as { _id: Types.ObjectId; status: string; shipments: unknown[] } | null;
    if (!o) return { ok: false, error: "Order not found." };
    if (["PENDING", "CANCELLED", "REFUNDED", "RETURNED"].includes(o.status)) return { ok: false, error: "This order can't receive delivery updates." };
    const hasShipmentInfo = v.carrier || v.trackingNumber || v.trackingUrl || v.estimatedDeliveryDate;
    if (hasShipmentInfo) {
      if (o.shipments.length) {
        const set: Record<string, unknown> = {};
        if (v.carrier) set["shipments.0.carrier"] = v.carrier;
        if (v.trackingNumber) set["shipments.0.trackingNumber"] = v.trackingNumber;
        if (v.trackingUrl) set["shipments.0.trackingUrl"] = v.trackingUrl;
        if (v.estimatedDeliveryDate) set["shipments.0.estimatedDeliveryDate"] = new Date(`${v.estimatedDeliveryDate}T00:00:00Z`);
        await Order.updateOne({ _id: o._id }, { $set: set } as never);
      } else {
        await Order.updateOne({ _id: o._id }, { $push: { shipments: { carrier: v.carrier || OWN_DELIVERY, trackingNumber: v.trackingNumber || undefined, trackingUrl: v.trackingUrl || undefined, status: "PENDING", estimatedDeliveryDate: v.estimatedDeliveryDate ? new Date(`${v.estimatedDeliveryDate}T00:00:00Z`) : undefined } } } as never);
      }
    }
    if (v.description) await Order.updateOne({ _id: o._id }, { $push: { statusHistory: { from: o.status, to: o.status, description: v.description, actorType: "ADMIN", actorUserId: admin.id } } } as never);
    await audit(admin, "order.update", "Order", v.orderNumber, { after: { description: v.description, carrier: v.carrier, trackingNumber: v.trackingNumber } });
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${v.orderNumber}`);
    return { ok: true, message: "Update saved. The customer will see it on their order." };
  } catch (e) { return failure(e); }
}

const refundInput = z.object({
  orderNumber: z.string().regex(numberRe),
  amount: z.coerce.number().positive().max(1_000_000).refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, "At most 2 decimals"),
  reason: z.string().trim().min(3, "Give a reason").max(200),
});

/** Records money that staff have already given back (cash or bank transfer). No money is moved by the site. */
export async function refundOrder(raw: unknown): Promise<OrderResult> {
  try {
    const admin = await requireAdmin("orders.refund");
    const p = refundInput.safeParse(raw);
    if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Invalid request." };
    const amount = Math.round(p.data.amount * 100);
    await db();
    const o = (await Order.findOne({ orderNumber: p.data.orderNumber }, "status").lean()) as unknown as { _id: Types.ObjectId; status: string } | null;
    if (!o) return { ok: false, error: "Order not found." };
    // Claims the amount in one atomic step, so two clicks (or two staff) can never record more than was paid.
    const pay = (await Payment.findOneAndUpdate(
      { orderId: o._id, status: { $in: ["CAPTURED", "PARTIALLY_REFUNDED"] }, $expr: { $lte: [{ $add: [{ $ifNull: ["$refundedAmount", 0] }, amount] }, "$amount"] } },
      { $inc: { refundedAmount: amount } }, { returnDocument: "after" },
    ).lean()) as unknown as { _id: Types.ObjectId; amount: number; refundedAmount: number } | null;
    if (!pay) {
      const cur = (await Payment.findOne({ orderId: o._id, status: { $in: ["CAPTURED", "PARTIALLY_REFUNDED"] } }, "amount refundedAmount").lean()) as unknown as { amount: number; refundedAmount?: number } | null;
      return { ok: false, error: cur ? `Only ${formatMoneyExact(cur.amount - (cur.refundedAmount ?? 0))} is left to refund.` : "No payment has been received for this order, so there is nothing to refund." };
    }
    const full = pay.refundedAmount >= pay.amount;
    const paymentStatus = full ? "REFUNDED" : "PARTIALLY_REFUNDED";
    const status = full && o.status !== "CANCELLED" ? "REFUNDED" : o.status;
    await Refund.create({ orderId: o._id, paymentId: pay._id, amount, status: "PROCESSED", processedAt: new Date(), reason: p.data.reason, initiatedById: admin.id });
    await Payment.updateOne({ _id: pay._id }, { status: paymentStatus });
    await Order.updateOne({ _id: o._id }, { paymentStatus, status, $push: { statusHistory: { from: o.status, to: status, note: `Refund of ${formatMoneyExact(amount)}: ${p.data.reason}`, actorType: "ADMIN", actorUserId: admin.id } } } as never);
    await audit(admin, "order.refund", "Order", p.data.orderNumber, { after: { amount } });
    if (full) queueOrderNotification(o._id, "REFUNDED", o.status);
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${p.data.orderNumber}`);
    return { ok: true, message: `Refund of ${formatMoneyExact(amount)} recorded.` };
  } catch (e) { return failure(e); }
}

/** Retry a failed customer email/SMS from the order's notification history. */
export async function retryOrderNotification(notificationId: string): Promise<OrderResult> {
  try {
    const admin = await requireAdmin("orders.write");
    if (!/^[a-f0-9]{24}$/i.test(notificationId)) return { ok: false, error: "Invalid request." };
    const r = await retryNotification(notificationId);
    await audit(admin, "order.notification.retry", "Notification", notificationId, { after: { ok: r.ok } });
    revalidatePath("/admin/orders");
    return r.ok ? { ok: true, message: "Sent." } : { ok: false, error: r.error ?? "Retry failed." };
  } catch (e) { return failure(e); }
}
