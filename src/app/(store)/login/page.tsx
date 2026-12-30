import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCustomer } from "@/server/auth/customer-session";
import { googleConfigured } from "@/server/auth/google";
import { emailConfigured } from "@/server/notify/email";
import { safeNext } from "@/lib/safe-next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

const ERRORS: Record<string, string> = {
  google_unavailable: "Google sign-in isn't available right now. Use your email and password instead.",
  google_failed: "We couldn't sign you in with Google. Please try again.",
  account_unavailable: "We couldn't use that Google account here. Please contact support.",
  rate_limited: "Too many attempts. Please wait a few minutes and try again.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : null, "/account");
  if (await getCustomer()) redirect(next);
  const err = typeof sp.error === "string" ? ERRORS[sp.error] ?? "Sign-in failed. Please try again." : undefined;
  return (
    <section className="mx-auto w-[92%] max-w-md py-12 lg:py-20">
      <LoginForm next={next} google={googleConfigured()} canReset={emailConfigured()} notice={sp.created === "1" ? "Your account is ready. Sign in with your email and password." : sp.reset === "1" ? "Password changed. Sign in with your new password." : undefined} initialError={err} initialMode={sp.mode === "signup" ? "signup" : "signin"} />
    </section>
  );
}
