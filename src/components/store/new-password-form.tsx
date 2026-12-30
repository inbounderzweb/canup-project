"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { completeSignupAction, resetPasswordAction } from "@/app/actions/customer/auth";
import { Busy } from "@/components/loading/brand-loader";
import { newPasswordError } from "@/lib/validate";

const TEXT = {
  signup: { title: "Create your password", hint: "At least 8 characters.", again: "/login?mode=signup", save: completeSignupAction, done: "/login?created=1" },
  reset: { title: "Choose a new password", hint: "At least 8 characters. You will be signed out on all devices.", again: "/forgot-password", save: resetPasswordAction, done: "/login?reset=1" },
};
const input = "h-12 w-full rounded-lg border border-line-strong bg-white px-4 text-[15px] text-ink outline-none focus:border-accent aria-[invalid=true]:border-red-500";

/** Opened from an email link; the link's token is after "#". Saves the password, then goes to the login page. */
export function NewPasswordForm({ kind, next }: { kind: keyof typeof TEXT; next?: string }) {
  const t = TEXT[kind], router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const aria = { "aria-invalid": !!error, "aria-describedby": error ? "password-err" : undefined };

  function save(e: FormEvent) {
    e.preventDefault();
    const bad = newPasswordError(password, confirm);
    if (bad) return setError(bad);
    setError("");
    start(async () => {
      const r = await t.save(window.location.hash.slice(1), password, confirm);
      if (r.ok) router.replace(t.done + (next ? `&next=${encodeURIComponent(next)}` : "")); else setError(r.error);
    });
  }

  return (
    <>
      <h1 className="text-center font-heading text-[32px] leading-tight font-bold text-heading">{t.title}</h1>
      <div className="mt-8 rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-7">
        <form onSubmit={save} noValidate className="space-y-4">
          {error && <p id="password-err" role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2.5 text-[14px] text-red-800">{error}</p>}
          <div>
            <label htmlFor="password" className="mb-1.5 block text-[14px] font-medium text-ink">Password</label>
            <div className="relative">
              <input id="password" {...aria} type={show ? "text" : "password"} autoComplete="new-password" maxLength={200} value={password} onChange={(e) => setPassword(e.target.value)} className={`${input} pr-16`} />
              <button type="button" onClick={() => setShow((v) => !v)} aria-pressed={show} aria-label={show ? "Hide passwords" : "Show passwords"} className="absolute inset-y-0 right-0 px-4 text-[13px] font-semibold text-body hover:text-ink">{show ? "Hide" : "Show"}</button>
            </div>
            <p className="mt-1.5 text-[13px] text-muted">{t.hint}</p>
          </div>
          <div>
            <label htmlFor="confirm" className="mb-1.5 block text-[14px] font-medium text-ink">Confirm password</label>
            <input id="confirm" {...aria} type={show ? "text" : "password"} autoComplete="new-password" maxLength={200} value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} />
          </div>
          <button disabled={pending} className="h-12 w-full rounded-full bg-accent text-[15px] font-bold text-snow transition-colors hover:bg-accent-hover disabled:opacity-60">{pending ? <Busy>Saving…</Busy> : "Save password"}</button>
        </form>
        <p className="mt-6 text-center text-[14px]"><Link href={t.again} className="font-semibold text-accent hover:underline">Link not working? Ask for a new one</Link></p>
      </div>
    </>
  );
}
