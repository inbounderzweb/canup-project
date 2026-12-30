import "server-only";
import { db } from "@/server/db";
import bcrypt from "bcryptjs";
import { PasswordReset, Session, SignupRequest, User } from "@/server/models";
import { randomToken, sha256 } from "./crypto";

export type LoginUser = { id: string; created: boolean } | { error: string };
const SUSPENDED = "This account is not available. Please contact support.";

const WRONG = "Incorrect email or password.";
const TAKEN = "An account with this email already exists. Sign in instead, or continue with Google.";
const MAX_FAILS = 8;
const LOCK_MS = 15 * 60 * 1000;
// Compared when there is nothing to compare with, so the response time doesn't reveal which emails have an account.
const DUMMY_HASH = bcrypt.hashSync(randomToken(), 12);
const isOwnerEmail = (email: string) => email === process.env.ADMIN_EMAIL?.trim().toLowerCase();

/** Creates a customer with email and password. `verified` is true only when they came through the link sent to that email. */
export async function registerWithEmail(v: { name: string; email: string; password: string; verified?: boolean }): Promise<LoginUser> {
  await db();
  // The owner's email is reserved even before the owner has a row: that row becomes a super admin.
  if (isOwnerEmail(v.email) || (await User.exists({ email: v.email }))) return { error: TAKEN };
  const now = new Date();
  try {
    const u = await User.create({ name: v.name, email: v.email, passwordHash: await bcrypt.hash(v.password, 12), passwordChangedAt: now, ...(v.verified ? { emailVerifiedAt: now } : { lastLoginAt: now }) });
    // Two sign-ups at the same instant: the older row wins (also covers a database without the unique email index).
    const first = (await User.findOne({ email: v.email }, "_id").sort({ _id: 1 }).lean()) as unknown as { _id: { toString(): string } } | null;
    if (first && String(first._id) !== String(u._id)) { await User.deleteOne({ _id: u._id }); return { error: TAKEN }; }
    return { id: String(u._id), created: true };
  } catch (e) {
    if ((e as { code?: number }).code === 11000) return { error: TAKEN };
    throw e;
  }
}

/** Sign-in with email and password. Staff and the owner use the admin login only; every failure reads the same. */
export async function userForPassword(email: string, password: string): Promise<LoginUser> {
  await db();
  const u = (await User.findOne({ email, deletedAt: null }, "+passwordHash status roleKeys failedLoginCount lockedUntil").lean()) as unknown as
    { _id: { toString(): string }; passwordHash?: string; status: string; roleKeys?: string[]; failedLoginCount?: number; lockedUntil?: Date } | null;
  const customer = u && !u.roleKeys?.length && !isOwnerEmail(email) ? u : null;
  const match = await bcrypt.compare(password, customer?.passwordHash ?? DUMMY_HASH);
  if (!customer) return { error: WRONG };
  if (customer.lockedUntil && customer.lockedUntil.getTime() > Date.now()) return { error: "Too many wrong passwords. Please try again in 15 minutes." };
  if (!match || !customer.passwordHash) {
    const fails = (customer.failedLoginCount ?? 0) + 1;
    await User.updateOne({ _id: customer._id }, fails >= MAX_FAILS ? { failedLoginCount: 0, lockedUntil: new Date(Date.now() + LOCK_MS) } : { $inc: { failedLoginCount: 1 } });
    return { error: WRONG };
  }
  if (customer.status !== "ACTIVE") return { error: SUSPENDED };
  await User.updateOne({ _id: customer._id }, { $set: { failedLoginCount: 0, lastLoginAt: new Date() }, $unset: { lockedUntil: 1 } });
  return { id: customer._id.toString(), created: false };
}

/** Changes a customer's password (the current one is required), or sets the first one on a Google-only account. */
export async function changePassword(userId: string, current: string, next: string): Promise<{ ok: true } | { ok: false; error: string }> {
  await db();
  const u = (await User.findOne({ _id: userId, deletedAt: null }, "+passwordHash roleKeys").lean()) as unknown as { passwordHash?: string; roleKeys?: string[] } | null;
  if (!u) return { ok: false, error: "Account not found." };
  if (u.roleKeys?.length) return { ok: false, error: "Staff passwords are managed in the admin panel." };
  if (u.passwordHash && !(await bcrypt.compare(current, u.passwordHash))) return { ok: false, error: "Your current password is incorrect." };
  await User.updateOne({ _id: userId }, { passwordHash: await bcrypt.hash(next, 12), passwordChangedAt: new Date() });
  return { ok: true };
}

const SIGNUP_MS = 24 * 3600 * 1000;

/** Step 1 of sign-up: a token to email. Null when the email already has an account. No account is created yet. */
export async function createSignupRequest(name: string, email: string): Promise<string | null> {
  await db();
  if (isOwnerEmail(email) || (await User.exists({ email }))) return null;
  const token = randomToken();
  await SignupRequest.create({ name, email, tokenHash: sha256(token), expiresAt: new Date(Date.now() + SIGNUP_MS) });
  return token;
}

/** Step 2 of sign-up: the token from the email plus the chosen password creates the account. The token works once. */
export async function completeSignup(token: string, password: string): Promise<{ ok: true; userId: string; email: string; name: string } | { ok: false; error: string }> {
  const EXPIRED = "This link has expired or was already used. Please create your account again.";
  await db();
  if (!token || token.length > 128) return { ok: false, error: EXPIRED };
  const now = new Date();
  const r = (await SignupRequest.findOneAndUpdate({ tokenHash: sha256(token), usedAt: null, expiresAt: { $gt: now } }, { usedAt: now }).lean()) as unknown as { email: string; name: string } | null;
  if (!r) return { ok: false, error: EXPIRED };
  const u = await registerWithEmail({ name: r.name, email: r.email, password, verified: true });
  if ("error" in u) return { ok: false, error: u.error };
  await SignupRequest.updateMany({ email: r.email, usedAt: null }, { usedAt: now }); // older links for the same email
  return { ok: true, userId: u.id, email: r.email, name: r.name };
}

const RESET_MS = 30 * 60 * 1000;

/** Creates a reset token for a customer account. Null for unknown, suspended, staff and owner emails; the caller must not reveal which. */
export async function createPasswordReset(email: string): Promise<{ token: string; name: string } | null> {
  await db();
  if (isOwnerEmail(email)) return null;
  const u = (await User.findOne({ email, status: "ACTIVE", deletedAt: null }, "name roleKeys").lean()) as unknown as { _id: { toString(): string }; name?: string; roleKeys?: string[] } | null;
  if (!u || u.roleKeys?.length) return null;
  const token = randomToken();
  await PasswordReset.create({ userId: u._id.toString(), tokenHash: sha256(token), expiresAt: new Date(Date.now() + RESET_MS) });
  return { token, name: u.name ?? "" };
}

/** Sets a new password with a token from the email. The token works once, and every device is signed out. */
export async function resetPassword(token: string, next: string): Promise<{ ok: true; userId: string; email: string; name: string } | { ok: false }> {
  await db();
  if (!token || token.length > 128) return { ok: false };
  const now = new Date();
  const r = (await PasswordReset.findOneAndUpdate({ tokenHash: sha256(token), usedAt: null, expiresAt: { $gt: now } }, { usedAt: now }).lean()) as unknown as { userId: { toString(): string } } | null;
  if (!r) return { ok: false };
  const userId = r.userId.toString();
  // The link reached this inbox, so the email is now proven to be theirs.
  const u = (await User.findOneAndUpdate(
    { _id: userId, status: "ACTIVE", deletedAt: null, $or: [{ roleKeys: { $exists: false } }, { roleKeys: { $size: 0 } }] },
    { $set: { passwordHash: await bcrypt.hash(next, 12), passwordChangedAt: now, emailVerifiedAt: now, failedLoginCount: 0 }, $unset: { lockedUntil: 1 } },
  ).lean()) as unknown as { email?: string; name?: string } | null;
  if (!u) return { ok: false };
  await PasswordReset.updateMany({ userId, usedAt: null }, { usedAt: now });
  await Session.updateMany({ userId, kind: "CUSTOMER", revokedAt: null }, { revokedAt: now, revokeReason: "SECURITY_CHANGE" });
  return { ok: true, userId, email: u.email ?? "", name: u.name ?? "" };
}

export type GoogleClaims = { sub: string; email: string; email_verified: boolean; name?: string; picture?: string };

/**
 * Google sign-in. Order matters for safety:
 *  1. Known Google subject → that account.
 *  2. Same email already registered → link Google to it (allowed ONLY because Google asserts email_verified), dropping
 *     any password that was set while the email was unproven.
 *  3. Otherwise create a new customer.
 * Google never grants admin access: staff roles come from the admin panel only, and the admin cookie is separate.
 */
export async function userForGoogle(c: GoogleClaims): Promise<LoginUser> {
  await db();
  if (!c.email_verified || !c.email) return { error: "Your Google email is not verified." };
  const email = c.email.trim().toLowerCase();
  const picture = c.picture && /^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//i.test(c.picture) ? c.picture : undefined;
  const now = new Date();

  const bySub = (await User.findOne({ "google.sub": c.sub, deletedAt: null }, "status").lean()) as unknown as { _id: { toString(): string }; status: string } | null;
  if (bySub) {
    if (bySub.status !== "ACTIVE") return { error: SUSPENDED };
    await User.updateOne({ _id: bySub._id }, { lastLoginAt: now, "google.lastUsedAt": now });
    return { id: bySub._id.toString(), created: false };
  }

  const byEmail = (await User.findOne({ email, deletedAt: null }, "status name avatarUrl google emailVerifiedAt roleKeys").lean()) as unknown as { _id: { toString(): string }; status: string; name?: string; avatarUrl?: string; emailVerifiedAt?: Date; roleKeys?: string[]; google?: { sub?: string } | null } | null;
  if (byEmail) {
    if (byEmail.status !== "ACTIVE") return { error: SUSPENDED };
    if (byEmail.google?.sub && byEmail.google.sub !== c.sub) return { error: "This email is linked to a different Google account." };
    // Anyone can sign up with an email they don't own. Google has now proved who owns this one, so a password set
    // before that proof, and every session opened with it, stops working.
    const unproven = !byEmail.emailVerifiedAt && !byEmail.roleKeys?.length;
    if (unproven) await Session.updateMany({ userId: byEmail._id.toString(), kind: "CUSTOMER", revokedAt: null }, { revokedAt: now, revokeReason: "SECURITY_CHANGE" });
    await User.updateOne({ _id: byEmail._id }, {
      ...(unproven ? { $unset: { passwordHash: 1 } } : {}),
      google: { sub: c.sub, email, emailVerified: true, linkedAt: now, lastUsedAt: now },
      emailVerifiedAt: now, lastLoginAt: now,
      ...(!byEmail.name && c.name ? { name: c.name.slice(0, 80) } : {}), ...(!byEmail.avatarUrl && picture ? { avatarUrl: picture } : {}),
    });
    return { id: byEmail._id.toString(), created: false };
  }
  try {
    const u = await User.create({ email, emailVerifiedAt: now, name: c.name?.slice(0, 80), avatarUrl: picture, google: { sub: c.sub, email, emailVerified: true, linkedAt: now, lastUsedAt: now }, lastLoginAt: now });
    return { id: String(u._id), created: true };
  } catch (e) {
    if ((e as { code?: number }).code === 11000) { // parallel first login: retry through the lookup path
      const again = (await User.findOne({ $or: [{ "google.sub": c.sub }, { email }] }, "_id").lean()) as unknown as { _id: { toString(): string } } | null;
      if (again) return { id: again._id.toString(), created: false };
    }
    throw e;
  }
}
