// Integration test: cash on delivery, manual delivery steps and customer insights. Creates and removes its own data.
// Run against a LOCAL database only:  MONGODB_URI=mongodb://127.0.0.1:27017/canup_test npm run cod:test
import assert from "node:assert/strict";
import { Types } from "mongoose";
import { connect, disconnect } from "./_env";
import { Inventory, InventoryMovement, Notification, Order, Payment, Product, User } from "../../src/server/models";
import { cancelOrder, collectCod, confirmCodOrder, reserveStock, restockReturned, voidCodPayment } from "../../src/server/commerce/orders";
import { allowedNext } from "../../src/server/commerce/order-flow";
import { COUNTED_SALE } from "../../src/server/commerce/sales";
import { NEW_ORDER } from "../../src/server/admin/unread";
import { buyerDetail, buyerOverview, recentSales } from "../../src/server/admin/customer-insights";
import { campaignSummary } from "../../src/server/admin/campaigns";
import { parseSalesFilters, salesMatch } from "../../src/server/admin/sales-report";
import { getOrderTrusted } from "../../src/server/customer/orders";
import { buildInvoiceForNotification } from "../../src/server/customer/invoice";
import type { PricedItem } from "../../src/server/commerce/pricing";

if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/.test(process.env.MONGODB_URI ?? "")) { console.error("Refusing to run: set MONGODB_URI to a local database."); process.exit(1); }

const TAG = "ZZTEST-COD";
const PHONES = { acct: "+614120000001", guest: "+614120000002", old: "+614120000003" };
const pid = new Types.ObjectId(), vid = new Types.ObjectId(), uid = new Types.ObjectId(), admin = String(new Types.ObjectId());
const DAY = 86_400_000;
let n = 0, passed = 0;
const ok = (m: string) => { passed++; console.log("  ✓", m); };
const item = (qty: number): PricedItem => ({ productId: pid, variantId: vid, sku: TAG, productName: "ZZ Can", variantLabel: "330 ml", unitRegularPrice: 1000, unitSalePrice: 800, quantity: qty, freeQuantity: 0, lineDiscount: 0, lineTotal: 800 * qty, taxAmount: 0, tracked: true });
type O = { status: string; paymentStatus: string; pricingSnapshot: { stockState: string } };
const get = async (id: Types.ObjectId) => (await Order.findById(id).lean()) as unknown as O;
const inv = async () => { const i = (await Inventory.findOne({ variantId: vid }).lean()) as unknown as { onHand: number; reserved: number }; return [i.onHand, i.reserved]; };
const sold = async () => ((await Product.collection.findOne({ _id: pid })) as unknown as { soldCount: number }).soldCount;

async function place(qty: number, o: { phone?: string; userId?: Types.ObjectId | null; daysAgo?: number } = {}) {
  const stock = await reserveStock([item(qty)]); assert(stock.ok);
  const num = `CANUP-991230-${String(80000 + ++n)}`;
  const doc = await Order.create({
    orderNumber: num, userId: o.userId ?? null, status: "PENDING", paymentMethod: "COD", paymentStatus: "PENDING", items: [item(qty)], subtotal: 800 * qty, grandTotal: 800 * qty,
    pricingSnapshot: { stockState: "RESERVED", reserved: stock.reserved }, contact: { name: TAG, phone: o.phone ?? PHONES.guest }, shippingAddress: { fullName: TAG }, billingAddress: { fullName: TAG },
    shippingMethodName: "test", idempotencyKey: `${TAG}-${Date.now()}-${n}`, reservationExpiresAt: new Date(Date.now() + 600_000), placedAt: new Date(Date.now() - (o.daysAgo ?? 0) * DAY),
  } as never);
  return { id: doc._id as Types.ObjectId, num };
}

async function cleanup() {
  const ids = (await Order.find({ "contact.name": TAG }, "_id").lean()).map((x) => x._id);
  await Promise.all([Payment.deleteMany({ orderId: { $in: ids } }), InventoryMovement.deleteMany({ orderId: { $in: ids } }), Notification.deleteMany({ "payload.orderNumber": /^CANUP-991230-8/ }), Order.deleteMany({ _id: { $in: ids } }), Product.collection.deleteOne({ _id: pid }), Inventory.deleteMany({ variantId: vid }), User.deleteMany({ mobile: PHONES.acct })]);
}

async function main() {
  await connect();
  await cleanup();
  await Product.collection.insertOne({ _id: pid, name: "ZZ Can", slug: "zz-test-cod", status: "DRAFT", soldCount: 0, variants: [] });
  await Inventory.create({ variantId: vid, productId: pid, sku: TAG, tracked: true, onHand: 100, reserved: 0 } as never);
  await User.create({ _id: uid, mobile: PHONES.acct, name: TAG } as never);

  console.log("Placing");
  const a = await place(3);
  assert.equal(await Order.countDocuments({ _id: a.id, ...COUNTED_SALE } as never), 0); ok("an unconfirmed order is not a sale");
  const race = await Promise.all([confirmCodOrder(a.id), confirmCodOrder(a.id), confirmCodOrder(a.id)]);
  assert.deepEqual(race, [true, true, true]); assert.deepEqual(await inv(), [97, 0]); assert.equal(await sold(), 3); assert.equal(await Payment.countDocuments({ orderId: a.id }), 1);
  let o = await get(a.id); assert.deepEqual([o.status, o.paymentStatus, o.pricingSnapshot.stockState], ["CONFIRMED", "PENDING", "CONSUMED"]); ok("three simultaneous confirmations: one sale, one payment row, stock 100→97");
  assert.equal(await Order.countDocuments({ _id: a.id, ...COUNTED_SALE } as never), 1); assert.equal(await Order.countDocuments({ _id: a.id, ...NEW_ORDER } as never), 1); ok("counts as a sale and as a new order for staff");
  const view = await getOrderTrusted(a.num); assert.equal(view?.payment.label, "Cash on delivery"); assert(view?.payment.due); assert((await buildInvoiceForNotification(a.num))!.length > 500); ok("customer sees Cash on delivery and gets an invoice");

  console.log("Cash");
  assert.equal(await collectCod(a.num, admin), false); ok("cash can't be recorded before delivery");
  await Order.updateOne({ _id: a.id }, { status: "DELIVERED" });
  assert.deepEqual((await Promise.all([collectCod(a.num, admin), collectCod(a.num, admin)])).sort(), [false, true]);
  assert.equal((await get(a.id)).paymentStatus, "CAPTURED"); assert.equal(await Payment.countDocuments({ orderId: a.id, status: "CAPTURED" }), 1); ok("cash is recorded once after delivery");

  console.log("Cancel and return");
  const b = await place(5); await confirmCodOrder(b.id); assert.deepEqual(await inv(), [92, 0]);
  assert(await cancelOrder(b.id, "test", { type: "ADMIN" })); o = await get(b.id);
  assert.deepEqual([o.paymentStatus, ...(await inv()), await sold()], ["CANCELLED", 97, 0, 3]); assert.equal(await confirmCodOrder(b.id), false); ok("cancelling returns stock, voids the payment and can't be re-confirmed");
  const c = await place(4); await confirmCodOrder(c.id);
  assert(allowedNext("DELIVERY_FAILED").includes("RETURNED")); await Order.updateOne({ _id: c.id }, { status: "RETURNED" }); await voidCodPayment(c.id);
  assert.deepEqual([await restockReturned(c.id), await restockReturned(c.id)], [true, false]); assert.deepEqual(await inv(), [97, 0]); ok("a refused parcel is restocked exactly once");
  const report = await salesMatch(parseSalesFilters({ range: "all" }));
  assert.equal(await Order.countDocuments({ $and: [report, { _id: { $in: [b.id, c.id] } }] } as never), 0); assert.equal(await Order.countDocuments({ _id: { $in: [b.id, c.id] }, ...COUNTED_SALE } as never), 0); ok("cancelled and refused orders are not sales");

  console.log("Insights");
  for (const x of [{ q: 10, userId: uid, phone: PHONES.acct }, { q: 2, userId: null, phone: PHONES.acct }, { q: 6, phone: PHONES.old, daysAgo: 200 }, { q: 1, phone: PHONES.old, daysAgo: 150 }]) { const p = await place(x.q, x); await confirmCodOrder(p.id); }
  const ask = (since: Date | null, segment: "away" | null = null) => buyerOverview({ since, q: TAG, segment, sort: { units: -1, _id: -1 }, skip: 0, limit: 10 });
  const all = await ask(null);
  assert.deepEqual(all.rows.map((r) => [r.phone, r.units, r.orders, r.segment]), [[PHONES.acct, 12, 2, "repeat"], [PHONES.old, 7, 2, "away"], [PHONES.guest, 3, 1, "new"]]);
  assert.equal(all.rows[0].userId, String(uid)); assert.equal(all.rows[0].favourite, "ZZ Can"); ok("ranked by products bought; guest order joined to the account with the same mobile");
  const month = await ask(new Date(Date.now() - 30 * DAY)); assert.deepEqual(month.rows.map((r) => r.units), [12, 3]); ok("a period only ranks people who bought in it");
  const away = await ask(new Date(Date.now() - 30 * DAY), "away"); assert.deepEqual(away.rows.map((r) => r.phone), [PHONES.old]); ok("the Slipping away group lists people with no order in the period");
  const d = await buyerDetail(String(uid)); assert.deepEqual([d?.units, d?.orders, d?.spent, d?.months.at(-1)?.units], [12, 2, 9600, 12]); assert.equal((await buyerDetail(PHONES.old))?.units, 7); assert.equal(await buyerDetail("+61412999999"), null); ok("buyer detail for accounts and guests");
  assert((await recentSales()).length >= 4); ok("latest orders");
  await Order.updateOne({ orderNumber: a.num }, { attribution: { visitorId: "v", source: "zz", medium: "m", campaign: "c" } } as never);
  await Order.updateOne({ _id: b.id }, { attribution: { visitorId: "v", source: "zz", medium: "m", campaign: "c" } } as never);
  const camp = await campaignSummary({ from: "", to: "", source: "zz", medium: "", campaign: "", q: "", view: "leads" }); assert.equal(camp.orders, 1); ok("campaign report counts the COD sale, not the cancelled one");
}
main().then(() => console.log(`\nALL ${passed} CHECKS PASSED`)).catch((e) => { console.error("\nFAILED:", e); process.exitCode = 1; }).finally(async () => { await cleanup().catch(() => {}); await disconnect(); });
