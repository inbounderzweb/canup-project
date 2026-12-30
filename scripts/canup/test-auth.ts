// Integration test of customer sign-up and sign-in (email + password, Google linking, lockout, reserved emails).
// Creates accounts at @canup-test.invalid and removes them again.
// Run: NODE_OPTIONS=--conditions=react-server npx tsx scripts/canup/test-auth.ts
import assert from "node:assert/strict";
import { connect, disconnect } from "./_env";
import { Session, User } from "../../src/server/models";
import { changePassword, registerWithEmail, userForGoogle, userForPassword, type LoginUser } from "../../src/server/auth/identity";
import { passwordError } from "../../src/lib/validate";

const mail = (n: string) => `${n}@canup-test.invalid`;
const PW = "correct horse 42";
let count = 0;
const ok = (m: string) => { count++; console.log("  ✓", m); };
const id = (u: LoginUser) => { assert("id" in u, "error" in u ? u.error : ""); return u.id; };
const no = (u: LoginUser) => assert("error" in u);
const google = (sub: string, email: string, email_verified = true) => ({ sub: `test-${sub}`, email, email_verified, name: "G Test" });
const row = async (i: string) => (await User.findById(i, "+passwordHash emailVerifiedAt google roleKeys").lean()) as unknown as { passwordHash?: string; emailVerifiedAt?: Date; google?: { sub: string }; roleKeys?: string[] };
const cleanup = async () => {
  const ids = (await User.find({ email: /@canup-test\.invalid$/ }, "_id").lean()).map((u) => u._id);
  await Session.deleteMany({ userId: { $in: ids } }); await User.deleteMany({ _id: { $in: ids } });
};

async function main() {
  await connect(); await cleanup();
  assert(passwordError("short")); assert(passwordError("aaaaaaaaaa")); assert(passwordError("password1")); assert.equal(passwordError(PW), null); ok("weak passwords refused");

  const a = id(await registerWithEmail({ name: "A Test", email: mail("a"), password: PW }));
  const ra = await row(a); assert(ra.passwordHash?.startsWith("$2") && !ra.passwordHash.includes(PW) && !ra.emailVerifiedAt && !ra.roleKeys?.length); ok("sign-up stores a bcrypt hash, no roles, email unverified");
  no(await registerWithEmail({ name: "A Two", email: mail("a"), password: PW })); ok("the same email cannot sign up twice");
  const race = await Promise.all([1, 2].map(() => registerWithEmail({ name: "R", email: mail("race"), password: PW }))); assert.equal(await User.countDocuments({ email: mail("race") }), 1); assert(race.filter((r) => "id" in r).length <= 1); ok("two simultaneous sign-ups leave one account");
  assert.equal(id(await userForPassword(mail("a"), PW)), a); no(await userForPassword(mail("a"), "wrong password")); no(await userForPassword(mail("nobody"), PW)); ok("right password signs in; wrong password and unknown email don't");

  const owner = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (owner) { no(await registerWithEmail({ name: "X", email: owner, password: PW })); no(await userForPassword(owner, PW)); ok("the owner's email is reserved"); }
  const staff = id(await registerWithEmail({ name: "S", email: mail("staff"), password: PW })); await User.updateOne({ _id: staff }, { roleKeys: ["SUPPORT_STAFF"] });
  no(await userForPassword(mail("staff"), PW)); ok("staff cannot use the store login");

  for (let i = 0; i < 8; i++) await userForPassword(mail("a"), "nope nope"); const locked = await userForPassword(mail("a"), PW); assert("error" in locked && /15 minutes/.test(locked.error)); ok("8 wrong passwords lock the account, even for the right one");
  await User.updateOne({ _id: a }, { $unset: { lockedUntil: 1 } });
  assert(!(await changePassword(a, "wrong", "another good one")).ok); assert((await changePassword(a, PW, "another good one")).ok); no(await userForPassword(mail("a"), PW)); id(await userForPassword(mail("a"), "another good one")); ok("password change needs the current one and replaces it");
  await User.updateOne({ _id: a }, { status: "SUSPENDED" }); no(await userForPassword(mail("a"), "another good one")); ok("suspended accounts cannot sign in");

  const g = id(await userForGoogle(google("1", mail("g")))); assert.equal(id(await userForGoogle(google("1", mail("g")))), g); no(await userForGoogle(google("2", mail("h"), false))); no(await userForPassword(mail("g"), "")); ok("Google creates one account; unverified Google email refused; no password login without a password");
  assert((await changePassword(g, "", PW)).ok); assert.equal(id(await userForPassword(mail("g"), PW)), g); await userForGoogle(google("1", mail("g"))); assert((await row(g)).passwordHash); ok("a Google account can add a password and keep both");
  const squat = id(await registerWithEmail({ name: "Squatter", email: mail("victim"), password: PW }));
  await Session.create({ userId: squat, kind: "CUSTOMER", authMethod: "PASSWORD", tokenHash: `test-${Date.now()}`, expiresAt: new Date(Date.now() + 1e6), idleExpiresAt: new Date(Date.now() + 1e6) });
  assert.equal(id(await userForGoogle(google("3", mail("victim")))), squat); assert(!(await row(squat)).passwordHash); assert.equal(await Session.countDocuments({ userId: squat, revokedAt: null }), 0); no(await userForPassword(mail("victim"), PW)); ok("when Google proves who owns an email, an earlier password and its sessions stop working");
}
main().then(() => console.log(`\nALL ${count} CHECKS PASSED`)).catch((e) => { console.error("\nFAILED:", e.stack ?? e.message); process.exitCode = 1; }).finally(async () => { await cleanup().catch((e) => console.error("cleanup", e.message)); await disconnect(); });
