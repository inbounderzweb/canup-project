"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset, type ResetState } from "@/app/actions/customer/auth";
import { Busy } from "@/components/loading/brand-loader";

export function ForgotForm() {
  const [state, submit, pending] = useActionState<ResetState, FormData>(requestPasswordReset, undefined);
  return (
    <>
      <h1 className="text-center font-heading text-[32px] leading-tight font-bold text-heading">Forgot your password?</h1>
      <div className="mt-8 rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-7">
        {state?.sent ? (
          <p role="status" className="text-[15px] leading-relaxed text-ink">If <b className="break-all">{state.email}</b> has a Canup account, we&apos;ve sent a link to choose a new password. It works for 30 minutes. Check your spam folder too.</p>
        ) : (
          <form action={submit} noValidate className="space-y-4">
            <p className="text-[15px] text-body">Enter your email and we&apos;ll send you a link to choose a new password.</p>
            {state?.error && <p id="email-err" role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2.5 text-[14px] text-red-800">{state.error}</p>}
            <div>
              <label htmlFor="email" className="mb-1.5 block text-[14px] font-medium text-ink">Email</label>
              <input id="email" name="email" type="email" autoComplete="username" maxLength={254} defaultValue={state?.email} aria-invalid={!!state?.error} aria-describedby={state?.error ? "email-err" : undefined} className="h-12 w-full rounded-lg border border-line-strong bg-white px-4 text-[15px] text-ink outline-none focus:border-accent" />
            </div>
            <button disabled={pending} className="h-12 w-full rounded-full bg-accent text-[15px] font-bold text-snow transition-colors hover:bg-accent-hover disabled:opacity-60">{pending ? <Busy>Sending…</Busy> : "Send link"}</button>
          </form>
        )}
        <p className="mt-6 text-center text-[14px]"><Link href="/login" className="font-semibold text-accent hover:underline">Back to sign in</Link></p>
      </div>
    </>
  );
}
