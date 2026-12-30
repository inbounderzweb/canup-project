"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { emailError, newPasswordError, passwordError } from "@/lib/validate";
import { clientMeta } from "@/server/auth/request";
import { changePassword, completeSignup, createPasswordReset, createSignupRequest, resetPassword, userForPassword } from "@/server/auth/identity";
import { createCustomerSession, destroyCustomerSession, getCustomer, revokeCustomerSessions } from "@/server/auth/customer-session";
import { rateLimit } from "@/server/auth/rate-limit";
import { auditCustomer } from "@/server/customer/audit";
import { emailConfigured } from "@/server/notify/email";
import { queueAccountEmail } from "@/server/notify/account-notify";

export type AuthState = { sent?: boolean; error?: string; fields?: Partial<Record<"name" | "email" | "password", string>>; name?: string; email?: string } | undefined;

const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
const SLOW_DOWN = "Too many attempts. Please wait 15 minutes and try again.";
const cleanName = (raw: unknown) => String(raw ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim();
const cleanEmail = (raw: unknown) => String(raw ?? "").trim().toLowerCase();

export async function signInWithEmail(_p: AuthState, form: FormData): Promise<AuthState> {
  const email = cleanEmail(form.get("email")), password = String(form.get("password") ?? "");
  const bad = emailError(email);
  if (bad || !password) return { email, fields: { ...(bad ? { email: bad } : {}), ...(!password ? { password: "Enter your password." } : {}) } };
  const { ip } = await clientMeta();
  if (!(await rateLimit(`cust-login-ip:${ip}`, 30, 900)) || !(await rateLimit(`cust-login:${email}`, 10, 900))) return { email, error: SLOW_DOWN };
  const u = await userForPassword(email, password.slice(0, 200));
  if ("error" in u) return { email, error: u.error };
  await createCustomerSession(u.id, "PASSWORD");
  await auditCustomer(u.id, "customer.login.password", "User", u.id);
  redirect(safeNext(String(form.get("next") ?? ""), "/account"));
}

/** Step 1 of "Create account": name and email only. The answer is the same whether or not the email already has an account. */
export async function signUpWithEmail(_p: AuthState, form: FormData): Promise<AuthState> {
  const name = cleanName(form.get("name")), email = cleanEmail(form.get("email"));
  const fields: NonNullable<AuthState>["fields"] = {};
  if (name.length < 2 || name.length > 80) fields.name = "Enter your name.";
  const badEmail = emailError(email);
  if (badEmail) fields.email = badEmail;
  if (Object.keys(fields).length) return { name, email, fields };
  const site = siteUrl();
  if (!emailConfigured() || !site) return { name, email, error: "We can't create accounts by email right now. Please contact support." };
  const { ip } = await clientMeta();
  if (!(await rateLimit(`cust-signup-ip:${ip}`, 10, 3600)) || !(await rateLimit(`cust-signup:${email}`, 5, 3600))) return { name, email, error: "Too many attempts. Please wait an hour and try again." };
  const next = safeNext(String(form.get("next") ?? ""), "/account");
  after(async () => {
    try {
      const token = await createSignupRequest(name, email);
      // After "#" the token never reaches server logs or analytics.
      if (token) queueAccountEmail("SIGNUP", email, name, `${site}/create-password${next === "/account" ? "" : `?next=${encodeURIComponent(next)}`}#${token}`);
      else queueAccountEmail("ACCOUNT_EXISTS", email, name);
    } catch (e) { console.error("[auth] sign-up failed", e instanceof Error ? e.message : e); }
  });
  return { sent: true, name, email };
}

/** Step 2: the link's token plus the chosen password creates the account. They then sign in on the login page. */
export async function completeSignupAction(token: string, password: string, confirm: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const bad = newPasswordError(password, confirm);
  if (bad) return { ok: false, error: bad };
  const { ip } = await clientMeta();
  if (!(await rateLimit(`cust-signup-use:${ip}`, 20, 900))) return { ok: false, error: SLOW_DOWN };
  const r = await completeSignup(String(token ?? ""), String(password));
  if (!r.ok) return r;
  await auditCustomer(r.userId, "customer.signup.password", "User", r.userId);
  queueAccountEmail("WELCOME", r.email, r.name);
  return { ok: true };
}

/** Account settings: change the password, or set a first one on a Google account. Signs out every other device. */
export async function changePasswordAction(current: string, next: string): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const c = await getCustomer();
  if (!c) return { ok: false, error: "Please sign in to continue." };
  const bad = passwordError(String(next ?? ""));
  if (bad) return { ok: false, error: bad };
  if (!(await rateLimit(`cust-password:${c.id}`, 8, 900))) return { ok: false, error: SLOW_DOWN };
  const r = await changePassword(c.id, String(current ?? "").slice(0, 200), String(next));
  if (!r.ok) return r;
  await revokeCustomerSessions(c.id, c.sessionId);
  await auditCustomer(c.id, "customer.password.change", "User", c.id);
  queueAccountEmail("PASSWORD_CHANGED", c.email, c.name);
  return { ok: true, message: "Password saved. Other devices have been signed out." };
}

export type ResetState = { sent?: boolean; error?: string; email?: string } | undefined;

/** Step 1 of "Forgot password": emails a link. The answer is the same whether or not the account exists. */
export async function requestPasswordReset(_p: ResetState, form: FormData): Promise<ResetState> {
  const email = cleanEmail(form.get("email"));
  const bad = emailError(email);
  if (bad) return { email, error: bad };
  const site = siteUrl();
  if (!emailConfigured() || !site) return { email, error: "Password reset by email isn't available right now. Please contact support." };
  const { ip } = await clientMeta();
  if (!(await rateLimit(`cust-reset-ip:${ip}`, 10, 3600)) || !(await rateLimit(`cust-reset:${email}`, 3, 3600))) return { email, error: "Too many requests. Please wait an hour and try again." };
  // Looked up after the response, so the response time doesn't reveal which emails have an account either.
  after(async () => {
    try {
      const r = await createPasswordReset(email);
      // After "#" the token never reaches server logs or analytics.
      if (r) queueAccountEmail("PASSWORD_RESET", email, r.name, `${site}/reset-password#${r.token}`);
    } catch (e) { console.error("[auth] password reset failed", e instanceof Error ? e.message : e); }
  });
  return { sent: true, email };
}

/** Step 2: the link's token plus the new password. */
export async function resetPasswordAction(token: string, password: string, confirm: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const bad = newPasswordError(password, confirm);
  if (bad) return { ok: false, error: bad };
  const { ip } = await clientMeta();
  if (!(await rateLimit(`cust-reset-use:${ip}`, 20, 900))) return { ok: false, error: SLOW_DOWN };
  const r = await resetPassword(String(token ?? ""), String(password));
  if (!r.ok) return { ok: false, error: "This link has expired or was already used. Please ask for a new one." };
  await auditCustomer(r.userId, "customer.password.reset", "User", r.userId);
  queueAccountEmail("PASSWORD_CHANGED", r.email, r.name);
  return { ok: true };
}

export async function logoutAction(): Promise<void> {
  const c = await getCustomer();
  await destroyCustomerSession();
  if (c) await auditCustomer(c.id, "customer.logout", "Session", c.sessionId);
  redirect("/");
}

export async function logoutOtherDevices(): Promise<{ ok: boolean }> {
  const c = await getCustomer();
  if (!c) return { ok: false };
  await revokeCustomerSessions(c.id, c.sessionId);
  await auditCustomer(c.id, "customer.logout.others", "User", c.id);
  return { ok: true };
}
