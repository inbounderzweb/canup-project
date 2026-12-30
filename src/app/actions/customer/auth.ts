"use server";

import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import { emailError, passwordError } from "@/lib/validate";
import { clientMeta } from "@/server/auth/request";
import { changePassword, registerWithEmail, userForPassword } from "@/server/auth/identity";
import { createCustomerSession, destroyCustomerSession, getCustomer, revokeCustomerSessions } from "@/server/auth/customer-session";
import { rateLimit } from "@/server/auth/rate-limit";
import { auditCustomer } from "@/server/customer/audit";

export type AuthState = { error?: string; fields?: Partial<Record<"name" | "email" | "password", string>>; name?: string; email?: string } | undefined;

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

export async function signUpWithEmail(_p: AuthState, form: FormData): Promise<AuthState> {
  const name = cleanName(form.get("name")), email = cleanEmail(form.get("email")), password = String(form.get("password") ?? "");
  const fields: NonNullable<AuthState>["fields"] = {};
  if (name.length < 2 || name.length > 80) fields.name = "Enter your name.";
  const badEmail = emailError(email), badPassword = passwordError(password);
  if (badEmail) fields.email = badEmail;
  if (badPassword) fields.password = badPassword;
  if (Object.keys(fields).length) return { name, email, fields };
  const { ip } = await clientMeta();
  if (!(await rateLimit(`cust-signup-ip:${ip}`, 10, 3600)) || !(await rateLimit(`cust-signup:${email}`, 5, 3600))) return { name, email, error: SLOW_DOWN };
  const u = await registerWithEmail({ name, email, password });
  if ("error" in u) return { name, email, error: u.error };
  await createCustomerSession(u.id, "PASSWORD");
  await auditCustomer(u.id, "customer.signup.password", "User", u.id);
  redirect(safeNext(String(form.get("next") ?? ""), "/account"));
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
  return { ok: true, message: "Password saved. Other devices have been signed out." };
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
