"use server";

import { Types } from "mongoose";
import { z } from "zod";
import { db } from "@/server/db";
import { Inventory, Order } from "@/server/models";
import { isCountry, postalError, stateRequired } from "@/lib/countries";
import { phoneE164 } from "@/server/customer/schemas";
import { activeShippingMethods, cartLines, priceCart } from "@/server/commerce/pricing";
import { claimOffers, recordRedemptions, unclaimOffers } from "@/server/commerce/offers";
import { RESERVATION_MS, cancelOrder, confirmCodOrder, expirePendingOrders, nextOrderNumber, reserveStock } from "@/server/commerce/orders";
import { randomToken, sha256 } from "@/server/auth/crypto";
import { rateLimit } from "@/server/auth/rate-limit";
import { clientMeta } from "@/server/auth/request";
import { getDeliveryArea } from "@/server/commerce/delivery-area";
import { notServiceableMessage, serviceable } from "@/lib/delivery-area";
import { getCustomer } from "@/server/auth/customer-session";
import { attributionForCheckout } from "@/server/marketing/campaigns";
import { CURRENCY } from "@/lib/currency";

export type Quote = { ok: true; subtotal: number; shipping: number; discount: number; tax: number; total: number; methods: Awaited<ReturnType<typeof activeShippingMethods>> } | { ok: false; error: string };

/** Totals shown on the checkout page. Authoritative totals are recomputed again when the order is created. */
export async function getCheckoutQuote(lines: unknown, shippingMethodId?: string, country?: string): Promise<Quote> {
  const to = typeof country === "string" && isCountry(country) ? country : undefined;
  const methods = await activeShippingMethods(to);
  const chosen = shippingMethodId && methods.some((m) => m.id === shippingMethodId) ? shippingMethodId : methods[0]?.id;
  const me = await getCustomer();
  const p = await priceCart(lines, chosen, { userId: me?.id ?? null, country: to });
  if (!p.ok) return p;
  return { ok: true, subtotal: p.subtotal, shipping: p.shippingTotal, discount: p.discountTotal, tax: p.taxTotal, total: p.grandTotal, methods };
}

const text = (min: number, max: number, help: string) => z.string().trim().min(min, help).max(max, `Use at most ${max} characters`);

const checkoutInput = z.object({
  lines: cartLines,
  shippingMethodId: z.string().regex(/^[a-f0-9]{24}$/, "Choose a delivery method"),
  idempotencyKey: z.string().uuid(),
  contact: z.object({ name: text(2, 80, "Enter your full name"), phone: phoneE164, email: z.string().trim().min(1, "Enter your email address").pipe(z.email("Enter a valid email address").max(200)).transform((s) => s.toLowerCase()) }),
  address: z.object({
    line1: text(3, 150, "Enter the address"), line2: z.string().trim().max(150).default(""), landmark: z.string().trim().max(100).default(""),
    city: text(2, 80, "Enter the city"), state: z.string().trim().max(80).default(""), postalCode: z.string().trim().toUpperCase().max(12).default(""),
    country: z.string().refine(isCountry, "Select your country"),
  }).superRefine((a, ctx) => {
    if (!isCountry(a.country)) return;
    const postal = postalError(a.country, a.postalCode);
    if (postal) ctx.addIssue({ code: "custom", path: ["postalCode"], message: postal });
    if (stateRequired(a.country) && a.state.length < 2) ctx.addIssue({ code: "custom", path: ["state"], message: "Enter the state, province or region" });
  }),
  customerNote: z.string().trim().max(300).default(""),
});

export type CheckoutResult =
  | { ok: true; orderNumber: string; accessToken: string }
  | { ok: false; error: string; fields?: Record<string, string> };

export async function createCheckout(raw: unknown): Promise<CheckoutResult> {
  const p = checkoutInput.safeParse(raw);
  if (!p.success) {
    const fields: Record<string, string> = {};
    for (const i of p.error.issues) fields[i.path.join(".")] ??= i.message;
    return { ok: false, error: "Please check the highlighted details.", fields };
  }
  const input = p.data;
  const me = await getCustomer(); // identity comes from the session cookie only; the client never supplies a user id
  const { ip, userAgent } = await clientMeta();
  if (!(await rateLimit(`checkout:${ip}`, 15, 600))) return { ok: false, error: "Too many attempts. Please wait a few minutes and try again." };
  await db();
  void expirePendingOrders(); // housekeeping; never blocks the customer

  // Retry of the same attempt (double click, lost response): finish or hand back the order that already exists.
  const existing = (await Order.findOne({ idempotencyKey: input.idempotencyKey }, "orderNumber paymentMethod").lean()) as unknown as { _id: Types.ObjectId; orderNumber: string; paymentMethod?: string } | null;
  if (existing) {
    if (existing.paymentMethod !== "COD" || !(await confirmCodOrder(existing._id))) return { ok: false, error: "This order was already processed. Start a new checkout." };
    // The access token is only ever returned at creation; a retry mints a fresh one, which replaces it.
    const token = randomToken(24);
    await Order.updateOne({ _id: existing._id }, { accessTokenHash: sha256(token) });
    return { ok: true, orderNumber: existing.orderNumber, accessToken: token };
  }

  // Delivery area is enforced here too: the checkout screen check is only a convenience.
  const area = await getDeliveryArea();
  if (!serviceable(area, input.address.country, input.address.postalCode)) return { ok: false, error: notServiceableMessage(area), fields: { [area.mode === "POSTAL" && input.address.country === area.postalCountry ? "address.postalCode" : "address.country"]: "Not deliverable" } };

  // Server-side re-pricing: free quantities, savings and the payable amount are recomputed here; nothing from the browser is trusted.
  const priced = await priceCart(input.lines, input.shippingMethodId, { userId: me?.id ?? null, country: input.address.country });
  if (!priced.ok) return priced;
  if (!priced.method) return { ok: false, error: "Choose a delivery method." };

  const stock = await reserveStock(priced.items);
  if (!stock.ok) return stock;

  // Take one redemption per applied offer (total cap is enforced atomically). Lost the race → hand the stock back and re-quote.
  const offerIds = priced.items.filter((i) => i.offer && i.offer.freeQuantity > 0).map((i) => i.offer!.offerId);
  const claim = await claimOffers(offerIds);
  const rollbackHolds = async () => { for (const r of stock.reserved) await Inventory.updateOne({ variantId: r.variantId, reserved: { $gte: r.qty } }, { $inc: { reserved: -r.qty } }); };
  if (!claim.ok) { await rollbackHolds(); return { ok: false, error: "An offer in your cart has just ended. Please review your cart." }; }

  const token = randomToken(24);
  const orderNumber = await nextOrderNumber();
  const attribution = await attributionForCheckout(me?.id ?? null);
  const addr = { fullName: input.contact.name, phone: input.contact.phone, line1: input.address.line1, line2: input.address.line2 || undefined, landmark: input.address.landmark || undefined, city: input.address.city, state: input.address.state || undefined, postalCode: input.address.postalCode || undefined, country: input.address.country };
  let order;
  try {
    order = await Order.create({
      orderNumber, userId: me ? new Types.ObjectId(me.id) : null, status: "PENDING", paymentMethod: "COD", paymentStatus: "PENDING", currency: CURRENCY,
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      items: priced.items.map(({ tracked, ...i }) => i),
      subtotal: priced.subtotal, discountTotal: 0, shippingTotal: priced.shippingTotal, packingTotal: 0, taxTotal: 0, grandTotal: priced.grandTotal,
      pricingSnapshot: { version: 2, note: "Variant Buy X Get Y offers applied; packing and tax not applied (rules pending)", offerSavings: priced.items.reduce((a, i) => a + (i.offer?.savedAmount ?? 0), 0), offerIds: [...new Set(offerIds)], stockState: stock.reserved.length ? "RESERVED" : "NONE", reserved: stock.reserved },
      contact: { name: input.contact.name, phone: input.contact.phone, email: input.contact.email || undefined },
      shippingAddress: addr, billingAddress: addr, shippingMethodId: priced.method.id, shippingMethodName: priced.method.name,
      customerNote: input.customerNote || undefined, idempotencyKey: input.idempotencyKey, accessTokenHash: sha256(token),
      reservationExpiresAt: new Date(Date.now() + RESERVATION_MS), statusHistory: [{ from: null, to: "PENDING", note: "Order created", actorType: "CUSTOMER" }],
      ipAddress: ip, userAgent, attribution,
    });
  } catch (e) {
    await rollbackHolds();
    await unclaimOffers(claim.claimed);
    if ((e as { code?: number }).code === 11000) return { ok: false, error: "This checkout is already in progress. Refresh and try again." };
    console.error("order create failed", e instanceof Error ? e.message : e);
    return { ok: false, error: "Could not create your order. Please try again." };
  }

  // Per-customer cap bookkeeping. The total cap was already taken atomically above, so a failure here must not fail the order.
  await recordRedemptions(order._id, me?.id ?? null, priced.items).catch((e) => console.error("offer redemption record failed", e instanceof Error ? e.message : e));

  try {
    if (await confirmCodOrder(order._id)) return { ok: true, orderNumber, accessToken: token };
    return { ok: false, error: "An item just sold out. Please review your cart." };
  } catch (e) {
    console.error("cod confirm failed", e instanceof Error ? e.message : e);
    await cancelOrder(order._id, "Order could not be confirmed", { type: "SYSTEM" }).catch(() => {}); // otherwise the stock hold expires by itself
    return { ok: false, error: "Could not place your order. Please try again." };
  }
}
