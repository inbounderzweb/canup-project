// Integration test: SMTP email, SMS, order notifications and password reset. Uses a fake mail server and a fake SMS gateway; sends nothing.
// Run against a LOCAL database only:  MONGODB_URI=mongodb://127.0.0.1:27017/canup_test NODE_OPTIONS=--conditions=react-server npx tsx scripts/canup/test-notify.ts
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { Types } from "mongoose";
import { connect, disconnect } from "./_env";
import { fakeSmtp, mailText } from "./_fake-smtp";
import { Notification, Order, PasswordReset, Session, SignupRequest, User } from "../../src/server/models";
import { emailConfigured, sendEmail } from "../../src/server/notify/email";
import { notifyOrder, retryNotification } from "../../src/server/notify/order-notify";
import { completeSignup, createPasswordReset, createSignupRequest, resetPassword, userForPassword } from "../../src/server/auth/identity";
import { guestOrderToken, guestTokenValid } from "../../src/server/auth/crypto";

if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/.test(process.env.MONGODB_URI ?? "")) { console.error("Refusing to run: set MONGODB_URI to a local database."); process.exit(1); }
const PORT = 25987, TAG = "ZZTEST-NOTIFY", mail = (n: string) => `${n}@canup-test.invalid`;
Object.assign(process.env, { SMTP_HOST: "127.0.0.1", SMTP_PORT: String(PORT), SMTP_USER: "user", SMTP_PASS: "right", EMAIL_FROM_ADDRESS: "shop@canup-test.invalid", EMAIL_FROM_NAME: "Canup", EMAIL_ENABLED: "true", EMAIL_ADMIN_TO: "owner@canup-test.invalid", SESSION_SECRET: "test-secret", NEXT_PUBLIC_SITE_URL: "https://shop.example", SMS_PROVIDER: "twilio", TWILIO_ACCOUNT_SID: "AC1", TWILIO_AUTH_TOKEN: "tok", TWILIO_FROM: "+15005550006", SMS_ADMIN_TO: "+61412000098" });
const box = fakeSmtp(PORT, "right");
const texts: URLSearchParams[] = []; let smsDown = false;
const realFetch = globalThis.fetch;
globalThis.fetch = (async (u: string | URL | Request, init?: RequestInit) => {
  if (!String(u).startsWith("https://api.twilio.com/2010-04-01/Accounts/AC1/")) return realFetch(u, init);
  assert.equal((init!.headers as Record<string, string>).Authorization, `Basic ${Buffer.from("AC1:tok").toString("base64")}`);
  if (smsDown) return Response.json({ code: 21211, message: "Invalid 'To' number" }, { status: 400 });
  texts.push(init!.body as URLSearchParams); return Response.json({ sid: "SM1" }, { status: 201 });
}) as typeof fetch;

let n = 0; const ok = (m: string) => { n++; console.log("  ✓", m); };
const to = (a: string) => box.mails.filter((m) => m.to === a);

async function order(num: string, userId: Types.ObjectId | null, email: string) {
  const item = { productId: new Types.ObjectId(), variantId: new Types.ObjectId(), sku: TAG, productName: "ZZ Can", variantLabel: "330 ml", unitRegularPrice: 1000, unitSalePrice: 1000, quantity: 1, freeQuantity: 0, lineDiscount: 0, lineTotal: 1000, taxAmount: 0 };
  const o = await Order.create({ orderNumber: num, userId, status: "CONFIRMED", paymentMethod: "COD", paymentStatus: "PENDING", items: [item], subtotal: 1000, grandTotal: 1000, pricingSnapshot: {}, contact: { name: "Test Buyer", phone: "+61412000097", email }, shippingAddress: { fullName: TAG }, billingAddress: { fullName: TAG }, shippingMethodName: "x", idempotencyKey: `${TAG}-${num}`, statusHistory: [{ from: "PENDING", to: "CONFIRMED", actorType: "SYSTEM" }] } as never);
  return o._id as Types.ObjectId;
}
async function cleanup() {
  const users = (await User.find({ email: /@canup-test\.invalid$/ }, "_id").lean()).map((u) => u._id);
  await Promise.all([Order.deleteMany({ idempotencyKey: new RegExp(`^${TAG}`) }), Notification.deleteMany({ "payload.orderNumber": /^CANUP-991229-7/ }), PasswordReset.deleteMany({ userId: { $in: users } }), SignupRequest.deleteMany({ email: /@canup-test\.invalid$/ }), Session.deleteMany({ userId: { $in: users } }), User.deleteMany({ _id: { $in: users } })]);
}

async function main() {
  await connect(); await cleanup(); await box.start();
  await Notification.collection.createIndex({ dedupeKey: 1 }, { unique: true });

  console.log("SMTP");
  assert(emailConfigured()); const msg = { to: mail("a"), subject: "Hi\r\nBcc: x@y.zz", html: "<p>x</p>", text: "x" };
  await sendEmail(msg); assert.match(box.mails[0].raw, /From: Canup <shop@canup-test\.invalid>/); assert(!/^Bcc:/m.test(box.mails[0].raw)); ok("sent from the shop's address; line breaks in a subject can't add headers");
  box.failNext(1); assert.equal((await sendEmail(msg)).attempts, 2); ok("a temporary refusal is tried again");
  process.env.SMTP_PASS = "wrong"; await assert.rejects(sendEmail(msg), /refused SMTP_USER/); process.env.SMTP_PASS = "right"; ok("a wrong password gives a clear error");

  console.log("Orders");
  const guest = "CANUP-991229-70001", member = "CANUP-991229-70002", uid = new Types.ObjectId();
  const g = await order(guest, null, mail("guest")), m = await order(member, uid, mail("member"));
  await Promise.all([notifyOrder(g, "CONFIRMED"), notifyOrder(g, "CONFIRMED"), notifyOrder(g, "CONFIRMED")]);
  assert.equal(to(mail("guest")).length, 1); assert.equal(to(mail("owner")).length, 1); assert.deepEqual(texts.map((t) => t.get("To")).sort(), ["+61412000097", "+61412000098"]); ok("a purchase sends one email and one SMS to the customer and to the owner, even when triggered three times");
  const body = mailText(to(mail("guest"))[0].raw), token = guestOrderToken(guest)!;
  assert(body.includes(`https://shop.example/order/${guest}?t=${token}`)); assert(guestTokenValid(guest, token)); assert(!guestTokenValid(member, token)); assert(!guestTokenValid(guest, "")); assert(/filename="?invoice-/.test(body)); assert(body.includes("$10.00") && !body.includes(".."+"00")); ok("guest email links to their own order only, with the invoice attached");
  await notifyOrder(m, "CONFIRMED"); assert(mailText(to(mail("member"))[0].raw).includes(`/account/orders/${member}`)); ok("signed-in customers get their account link");
  texts.length = 0; await Order.updateOne({ _id: g }, { status: "SHIPPED", shipments: [{ carrier: "Our van", trackingNumber: "T1", status: "SHIPPED" }], $push: { statusHistory: { from: "CONFIRMED", to: "SHIPPED", actorType: "ADMIN" } } } as never);
  await notifyOrder(g, "SHIPPED", "CONFIRMED"); assert.match(mailText(to(mail("guest"))[1].raw), /Our van/); assert.match(texts[0].get("Body")!, /has been shipped/); assert.equal(texts.length, 1); ok("a status change sends email and SMS to the customer");
  smsDown = true; await Order.updateOne({ _id: g }, { $push: { statusHistory: { from: "SHIPPED", to: "DELIVERED", actorType: "ADMIN" } } } as never); await notifyOrder(g, "DELIVERED", "SHIPPED");
  const failed = (await Notification.findOne({ "payload.orderNumber": guest, channel: "SMS", status: "FAILED" }).lean()) as unknown as { _id: unknown; lastError: string }; assert.match(failed.lastError, /21211/); assert.equal(to(mail("guest")).length, 3);
  smsDown = false; assert((await retryNotification(String(failed._id))).ok); ok("a failed SMS is recorded, doesn't stop the email, and can be retried");

  console.log("Create account");
  const first = (await createSignupRequest("New One", mail("fresh")))!, second = (await createSignupRequest("New One", mail("fresh")))!;
  assert.equal(await User.countDocuments({ email: mail("fresh") }), 0); ok("no account exists until the email link is used");
  const made = await Promise.all([completeSignup(second, "my password 1"), completeSignup(second, "my password 1")]); assert.equal(made.filter((x) => x.ok).length, 1); assert(!(await completeSignup(first, "other password 2")).ok); assert(!(await completeSignup("made-up", "x")).ok);
  const fresh = (await User.findOne({ email: mail("fresh") }).lean()) as unknown as { name: string; emailVerifiedAt?: Date }; assert(fresh.emailVerifiedAt && fresh.name === "New One"); assert("id" in (await userForPassword(mail("fresh"), "my password 1"))); ok("the link creates one confirmed account, once; they can sign in");
  assert.equal(await createSignupRequest("Again", mail("fresh")), null); ok("an email that already has an account gets no second one");
  const old = (await createSignupRequest("Late", mail("late")))!; await SignupRequest.updateOne({ email: mail("late") }, { expiresAt: new Date(Date.now() - 1000) }); assert(!(await completeSignup(old, "my password 1")).ok); ok("an expired sign-up link is refused");

  console.log("Forgot password");
  const hash = await bcrypt.hash("old password 1", 4);
  const cu = await User.create({ email: mail("cust"), name: "Cust", passwordHash: hash, failedLoginCount: 3, lockedUntil: new Date(Date.now() + 9e5) }); await User.create({ email: mail("staff"), roleKeys: ["SUPPORT_STAFF"], passwordHash: hash }); await User.create({ email: mail("off"), status: "SUSPENDED", passwordHash: hash });
  for (const e of ["nobody", "staff", "off"]) assert.equal(await createPasswordReset(mail(e)), null, e); ok("unknown, staff and suspended emails get no link");
  await Session.create({ userId: cu._id, kind: "CUSTOMER", authMethod: "PASSWORD", tokenHash: "zz-notify", expiresAt: new Date(Date.now() + 1e6), idleExpiresAt: new Date(Date.now() + 1e6) });
  const older = (await createPasswordReset(mail("cust")))!, r = (await createPasswordReset(mail("cust")))!;
  assert(!(await PasswordReset.findOne({ tokenHash: r.token }))); assert(!(await resetPassword("made-up", "new password 2")).ok);
  const twice = await Promise.all([resetPassword(r.token, "new password 2"), resetPassword(r.token, "new password 2")]); assert.equal(twice.filter((x) => x.ok).length, 1); assert(!(await resetPassword(older.token, "third password 3")).ok); ok("a link works once, and using it cancels older links");
  assert("id" in (await userForPassword(mail("cust"), "new password 2"))); assert("error" in (await userForPassword(mail("cust"), "old password 1"))); assert.equal(await Session.countDocuments({ userId: cu._id, revokedAt: null }), 0); ok("new password works, old one doesn't, the lock is lifted and every device is signed out");
  const late = (await createPasswordReset(mail("cust")))!; await PasswordReset.updateMany({ userId: cu._id, usedAt: null }, { expiresAt: new Date(Date.now() - 1000) }); assert(!(await resetPassword(late.token, "late password 4")).ok); ok("an expired link is refused");
}
main().then(() => console.log(`\nALL ${n} CHECKS PASSED`)).catch((e) => { console.error("\nFAILED:", e); process.exitCode = 1; }).finally(async () => { box.stop(); await cleanup().catch(() => {}); await disconnect(); setTimeout(() => process.exit(), 200); });
