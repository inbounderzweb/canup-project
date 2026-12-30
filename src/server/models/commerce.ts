import { Schema, type InferSchemaType } from "mongoose";
import { ACTIVE_STATUS, ObjectId, defineModel, int, money } from "./_shared";
import { SHIPMENT_STATUS } from "../../lib/shipment-tracking";
import { CURRENCY } from "@/lib/currency";

// ── Shipping methods ───────────────────────────────────────────────────────
const shippingMethodSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    description: String,
    charge: { ...money(), required: true },
    freeAboveSubtotal: money(),
    countries: { type: [String], default: [] }, // ISO alpha-2; empty = all
    minDays: int(0),
    maxDays: int(0),
    status: { type: String, enum: ACTIVE_STATUS, default: "ACTIVE" },
    sortOrder: { ...int(0), default: 0 },
  },
  { timestamps: true },
);
export type ShippingMethodDoc = InferSchemaType<typeof shippingMethodSchema>;
export const ShippingMethod = defineModel("ShippingMethod", shippingMethodSchema, "shipping_methods");

// ── Order ──────────────────────────────────────────────────────────────────
export const ORDER_STATUS = [
  "PENDING", "CONFIRMED", "PROCESSING", "PACKED", "SHIPPED", "OUT_FOR_DELIVERY",
  "DELIVERED", "DELIVERY_FAILED", "CANCELLED", "RETURN_REQUESTED", "RETURNED", "REFUNDED",
] as const;
export const PAYMENT_STATUS = ["CREATED", "PENDING", "AUTHORIZED", "CAPTURED", "FAILED", "CANCELLED", "PARTIALLY_REFUNDED", "REFUNDED"] as const;
export const PAYMENT_METHODS = ["ONLINE", "COD"] as const; // COD: paymentStatus stays PENDING until staff record the cash
export const ACTOR_TYPES = ["SYSTEM", "CUSTOMER", "ADMIN", "WEBHOOK"] as const;

const addressSnapshotSchema = new Schema(
  {
    fullName: String, phone: String, line1: String, line2: String, landmark: String, city: String,
    district: String, state: String, postalCode: String, country: String, company: String,
  },
  { _id: false },
);

// Snapshot of what was bought, at the price paid. Never re-read from the catalogue.
const orderItemSchema = new Schema({
  // Required for every line sold by this site. snapshotOnly lines have no product behind them.
  productId: { type: ObjectId, ref: "Product", required: [function (this: { snapshotOnly?: boolean }) { return !this.snapshotOnly; }, "productId is required"] },
  variantId: { type: ObjectId, required: [function (this: { snapshotOnly?: boolean }) { return !this.snapshotOnly; }, "variantId is required"] },
  snapshotOnly: { type: Boolean, default: false },
  sku: { type: String, required: true },
  productName: { type: String, required: true },
  variantLabel: { type: String, required: true },
  imageUrl: String,
  unitRegularPrice: { ...money(), required: true },
  unitSalePrice: { ...money(), required: true },
  quantity: { ...int(0), required: true }, // paid units
  freeQuantity: { ...int(0), default: 0 }, // units given free by a promotion
  lineDiscount: { ...money(), default: 0 },
  lineTotal: { ...money(), required: true }, // unitSalePrice * quantity - lineDiscount
  taxAmount: { ...money(), default: 0 },
  // Buy X Get Y snapshot (offer id, X/Y, pricing basis, savings) so the order stays explainable after the offer changes or is deleted.
  offer: { type: Schema.Types.Mixed, default: null },
});

const statusChangeSchema = new Schema(
  {
    from: { type: String, enum: [...ORDER_STATUS, null], default: null },
    to: { type: String, enum: ORDER_STATUS, required: true },
    note: String, // internal (staff only)
    description: { type: String, maxlength: 500 }, // customer-visible update written by staff
    actorType: { type: String, enum: ACTOR_TYPES, required: true },
    actorUserId: { type: ObjectId, ref: "User", default: null },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const shipmentSchema = new Schema(
  {
    carrier: { type: String, required: true },
    trackingNumber: String,
    trackingUrl: String,
    status: { type: String, enum: SHIPMENT_STATUS, default: "PENDING" },
    estimatedDeliveryDate: Date, // only ever set by staff
    shippedAt: Date,
    deliveredAt: Date,
  },
  { timestamps: true },
);

const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true }, // CANUP-YYMMDD-NNNNN
    userId: { type: ObjectId, ref: "User", default: null }, // null = guest checkout
    status: { type: String, enum: ORDER_STATUS, default: "PENDING" },
    paymentStatus: { type: String, enum: PAYMENT_STATUS, default: "CREATED" },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: "ONLINE" }, // ONLINE is reserved for a future card gateway
    currency: { type: String, default: CURRENCY },
    items: { type: [orderItemSchema], validate: [(v: unknown[]) => v.length > 0, "An order needs at least one item"] },
    subtotal: { ...money(), required: true },
    discountTotal: { ...money(), default: 0 },
    shippingTotal: { ...money(), default: 0 },
    packingTotal: { ...money(), default: 0 },
    taxTotal: { ...money(), default: 0 },
    grandTotal: { ...money(), required: true },
    couponCode: String,
    pricingSnapshot: { type: Schema.Types.Mixed, required: true }, // full pricing-engine output
    contact: { name: { type: String, required: true }, email: String, phone: { type: String, required: true } },
    shippingAddress: { type: addressSnapshotSchema, required: true },
    billingAddress: { type: addressSnapshotSchema, required: true },
    shippingMethodId: { type: ObjectId, ref: "ShippingMethod", default: null },
    shippingMethodName: { type: String, required: true },
    customerNote: String,
    idempotencyKey: { type: String, required: true, unique: true }, // one order per checkout attempt
    accessTokenHash: { type: String, select: false }, // guest order-view token (SHA-256); the token itself is only in the customer's URL
    reservationExpiresAt: Date, // unpaid orders release stock after this
    statusHistory: { type: [statusChangeSchema], default: [] },
    shipments: { type: [shipmentSchema], default: [] },
    placedAt: { type: Date, default: Date.now },
    seenAt: Date, // first time a staff member opened it; unset = new (admin sidebar badge)
    confirmedAt: Date,
    cancelledAt: Date,
    cancelReason: String,
    deliveredAt: Date,
    ipAddress: String,
    userAgent: String,
    // Last campaign click (UTM) of this browser within the attribution window, copied at checkout. Absent = no campaign.
    attribution: {
      type: new Schema({ visitorId: String, visitId: ObjectId, source: String, medium: String, campaign: String, term: String, content: String, landedAt: Date }, { _id: false }),
      default: undefined,
    },
  },
  { timestamps: true },
);
orderSchema.pre("validate", function () {
  type Line = { quantity: number; freeQuantity: number; unitSalePrice: number; lineDiscount: number; lineTotal: number };
  for (const [i, it] of (this.items as unknown as Line[]).entries()) {
    if (it.lineTotal !== it.unitSalePrice * it.quantity - it.lineDiscount) this.invalidate(`items.${i}.lineTotal`, "lineTotal is inconsistent");
    if (it.quantity + it.freeQuantity <= 0) this.invalidate(`items.${i}.quantity`, "An order line needs at least one unit");
  }
  const expected = this.subtotal - this.discountTotal + this.shippingTotal + this.packingTotal + this.taxTotal;
  if (this.grandTotal !== expected) this.invalidate("grandTotal", `grandTotal ${this.grandTotal} != ${expected}`);
});
orderSchema.index({ userId: 1, placedAt: -1 });
orderSchema.index({ "attribution.visitorId": 1 }, { sparse: true });
orderSchema.index({ "attribution.source": 1, "attribution.campaign": 1, placedAt: -1 }, { sparse: true });
orderSchema.index({ status: 1, placedAt: -1 });
orderSchema.index({ paymentStatus: 1, placedAt: -1 });
orderSchema.index({ "contact.phone": 1 });
orderSchema.index({ reservationExpiresAt: 1 }, { partialFilterExpression: { status: "PENDING" } });
orderSchema.index({ "items.productId": 1 });
orderSchema.index({ "shipments.trackingNumber": 1 });
orderSchema.index({ "shipments.status": 1 });
export type OrderDoc = InferSchemaType<typeof orderSchema>;
export const Order = defineModel("Order", orderSchema, "orders");

// ── Payment (cash on delivery; ONLINE is reserved for a future card gateway) ───
const paymentSchema = new Schema(
  {
    orderId: { type: ObjectId, ref: "Order", required: true },
    provider: { type: String, enum: ["COD", "ONLINE"], default: "COD" },
    providerOrderId: { type: String, required: true, unique: true }, // COD: "cod_<order number>"
    providerPaymentId: String,
    method: String, // cod | card | wallet | bank
    methodDetail: String, // card network; never card numbers
    amount: { ...money(), required: true, min: 1 },
    refundedAmount: { ...money(), default: 0 }, // total returned so far; never more than amount
    currency: { type: String, default: CURRENCY },
    status: { type: String, enum: PAYMENT_STATUS, default: "CREATED" },
    signatureVerifiedAt: Date,
    failureCode: String,
    failureReason: String,
    capturedAt: Date,
  },
  { timestamps: true },
);
paymentSchema.index({ providerPaymentId: 1 }, { unique: true, partialFilterExpression: { providerPaymentId: { $type: "string" } } });
paymentSchema.index({ orderId: 1 });
paymentSchema.index({ status: 1, createdAt: -1 });
export type PaymentDoc = InferSchemaType<typeof paymentSchema>;
export const Payment = defineModel("Payment", paymentSchema, "payments");

const refundSchema = new Schema(
  {
    orderId: { type: ObjectId, ref: "Order", required: true },
    paymentId: { type: ObjectId, ref: "Payment", required: true },
    providerRefundId: String,
    amount: { ...money(), required: true, min: 1 },
    status: { type: String, enum: ["REQUESTED", "PENDING", "PROCESSED", "FAILED"], default: "REQUESTED" },
    reason: String,
    initiatedById: { type: ObjectId, ref: "User", default: null },
    processedAt: Date,
  },
  { timestamps: true },
);
refundSchema.index({ providerRefundId: 1 }, { unique: true, partialFilterExpression: { providerRefundId: { $type: "string" } } });
refundSchema.index({ orderId: 1 });
export type RefundDoc = InferSchemaType<typeof refundSchema>;
export const Refund = defineModel("Refund", refundSchema, "refunds");

const returnRequestSchema = new Schema(
  {
    orderId: { type: ObjectId, ref: "Order", required: true },
    orderItemId: { type: ObjectId, default: null },
    quantity: { ...int(1), required: true },
    reason: { type: String, required: true },
    status: { type: String, enum: ["REQUESTED", "APPROVED", "REJECTED", "RECEIVED", "REFUNDED", "CANCELLED"], default: "REQUESTED" },
    adminNote: String,
    resolvedAt: Date,
  },
  { timestamps: true },
);
returnRequestSchema.index({ orderId: 1 });
returnRequestSchema.index({ status: 1, createdAt: -1 });
export type ReturnRequestDoc = InferSchemaType<typeof returnRequestSchema>;
export const ReturnRequest = defineModel("ReturnRequest", returnRequestSchema, "return_requests");

// Atomic sequences (order numbers): findOneAndUpdate({ _id }, { $inc: { seq: 1 } }, { upsert: true }).
const counterSchema = new Schema({ _id: { type: String }, seq: { ...int(0), default: 0 } });
export type CounterDoc = InferSchemaType<typeof counterSchema>;
export const Counter = defineModel("Counter", counterSchema, "counters");
