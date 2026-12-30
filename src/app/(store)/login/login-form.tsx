"use client";

import Link from "next/link";
import { useActionState, useState, type FormEvent } from "react";
import { signInWithEmail, signUpWithEmail, type AuthState } from "@/app/actions/customer/auth";
import { Busy } from "@/components/loading/brand-loader";
import { emailError, emailSuggestion } from "@/lib/validate";

type Mode = "signin" | "signup";
type Fields = NonNullable<NonNullable<AuthState>["fields"]>;

const input = "h-12 w-full rounded-lg border border-line-strong bg-white px-4 text-[15px] text-ink outline-none placeholder:text-muted focus:border-accent aria-[invalid=true]:border-red-500";

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[14px] font-medium text-ink">{label}</label>
      {children}
      {error && <p id={`${id}-err`} role="alert" className="mt-1.5 text-[13px] text-sale">{error}</p>}
    </div>
  );
}

export function LoginForm({ next, google, canReset, notice, initialError, initialMode }: { next: string; google: boolean; canReset: boolean; notice?: string; initialError?: string; initialMode: Mode }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [fromGoogle, setFromGoogle] = useState(initialError);
  const choose = (m: Mode) => { setMode(m); setFromGoogle(undefined); };
  const [typed, setTyped] = useState(""); // the email carries over when switching between the two tabs
  const signup = mode === "signup";
  return (
    <>
      <h1 className="text-center font-heading text-[32px] leading-tight font-bold text-heading">{signup ? "Create your account" : "Welcome back"}</h1>
      <p className="mt-2 text-center text-body">Track orders, save addresses and keep a wishlist.</p>
      <div className="mt-8 rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-7">
        <div role="tablist" aria-label="Sign in or create an account" className="mb-6 grid grid-cols-2 gap-1 rounded-full border border-line-strong p-1">
          {([["signin", "Sign in"], ["signup", "Create account"]] as const).map(([m, label]) => (
            <button key={m} type="button" role="tab" id={`tab-${m}`} aria-selected={mode === m} aria-controls="auth-panel" onClick={() => choose(m)}
              className={`rounded-full py-2.5 text-[14px] font-semibold transition-colors ${mode === m ? "bg-accent text-snow" : "text-body hover:text-ink"}`}>{label}</button>
          ))}
        </div>
        {google && (
          <>
            <a href={`/api/auth/google?next=${encodeURIComponent(next)}`} className="flex h-12 w-full items-center justify-center gap-3 rounded-full border border-line-strong bg-white text-[15px] font-medium text-ink transition-colors hover:border-navy">
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.5-4.1 7-10.2 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>
              Continue with Google
            </a>
            <div className="my-5 flex items-center gap-3 text-[13px] text-muted"><span className="h-px flex-1 bg-line-strong" />or with email<span className="h-px flex-1 bg-line-strong" /></div>
          </>
        )}
        {notice && !signup && <p role="status" className="mb-5 rounded-lg border border-green-300 bg-green-50 px-3 py-2.5 text-[14px] text-green-900">{notice}</p>}
        {/* key: each tab starts with its own clean errors */}
        <EmailForm key={mode} signup={signup} canReset={canReset} next={next} initialError={fromGoogle} email={typed} onEmail={setTyped} />
        <p className="mt-6 text-center text-[14px] text-body">
          {signup ? "Already have an account?" : "New to Canup?"}{" "}
          <button type="button" onClick={() => choose(signup ? "signin" : "signup")} className="font-semibold text-accent hover:underline">{signup ? "Sign in" : "Create an account"}</button>
        </p>
      </div>
    </>
  );
}

function EmailForm({ signup, canReset, next, initialError, email, onEmail }: { signup: boolean; canReset: boolean; next: string; initialError?: string; email: string; onEmail: (v: string) => void }) {
  const [state, submit, pending] = useActionState<AuthState, FormData>(signup ? signUpWithEmail : signInWithEmail, undefined);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [local, setLocal] = useState<Fields | null>(null); // browser checks; null = show what the server said
  const errors: Fields = local ?? state?.fields ?? {};
  const message = local ? undefined : state ? state.error : initialError;

  const checks: Record<keyof Fields, () => string | null> = {
    name: () => (!signup || name.trim().length >= 2 ? null : "Enter your name."),
    email: () => emailError(email),
    password: () => (signup || password ? null : "Enter your password."), // sign-up asks for it after the email link
  };
  const checkAll = (e: FormEvent) => {
    const found: Fields = {};
    for (const k of ["name", "email", "password"] as const) { const m = checks[k](); if (m) found[k] = m; }
    if (Object.keys(found).length) { e.preventDefault(); setLocal(found); document.getElementById(Object.keys(found)[0])?.focus(); } else setLocal(null);
  };
  const leave = (k: keyof Fields, value: string) => { if (value) setLocal((x) => ({ ...(x ?? state?.fields), [k]: checks[k]() ?? undefined })); };
  const fix = (k: keyof Fields) => setLocal((x) => ((x ?? state?.fields)?.[k] ? { ...(x ?? state?.fields), [k]: undefined } : x));
  const aria = (k: keyof Fields) => ({ id: k, name: k, "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `${k}-err` : undefined, onBlur: (e: { target: { value: string } }) => leave(k, e.target.value) });
  const suggestion = emailSuggestion(email);

  if (state?.sent) {
    return (
      <div id="auth-panel" role="tabpanel" aria-labelledby="tab-signup">
        <p role="status" className="text-[15px] leading-relaxed text-ink"><b>Check your email.</b> We&apos;ve sent a link to <b className="break-all">{state.email}</b>. Open it to choose your password and finish creating your account. It works for 24 hours. Check your spam folder too.</p>
      </div>
    );
  }

  return (
    <form id="auth-panel" role="tabpanel" aria-labelledby={`tab-${signup ? "signup" : "signin"}`} action={submit} onSubmit={checkAll} noValidate className="space-y-4">
      {message && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2.5 text-[14px] text-red-800">{message}</p>}
      <input type="hidden" name="next" value={next} />
      {signup && (
        <Field id="name" label="Full name" error={errors.name}>
          <input {...aria("name")} autoComplete="name" maxLength={80} value={name} onChange={(e) => { setName(e.target.value); fix("name"); }} className={input} />
        </Field>
      )}
      <Field id="email" label="Email" error={errors.email}>
        <input {...aria("email")} type="email" autoComplete={signup ? "email" : "username"} maxLength={254} placeholder="name@company.com" value={email} onChange={(e) => { onEmail(e.target.value); fix("email"); }} className={input} />
        {suggestion && <p className="mt-1.5 text-[13px] text-body">Did you mean <button type="button" onClick={() => { onEmail(suggestion); fix("email"); }} className="font-semibold text-accent underline">{suggestion}</button>?</p>}
      </Field>
      {!signup && <Field id="password" label="Password" error={errors.password}>
        <div className="relative">
          <input {...aria("password")} type={show ? "text" : "password"} autoComplete="current-password" maxLength={200} value={password} onChange={(e) => { setPassword(e.target.value); fix("password"); }} className={`${input} pr-16`} />
          <button type="button" onClick={() => setShow((v) => !v)} aria-pressed={show} aria-label={show ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 px-4 text-[13px] font-semibold text-body hover:text-ink">{show ? "Hide" : "Show"}</button>
        </div>
      </Field>}
      {signup && <p className="text-[13px] text-muted">We&apos;ll email you a link to choose your password.</p>}
      <button disabled={pending} className="h-12 w-full rounded-full bg-accent text-[15px] font-bold text-snow transition-colors hover:bg-accent-hover disabled:opacity-60">
        {pending ? <Busy>{signup ? "Sending link…" : "Signing in…"}</Busy> : signup ? "Create account" : "Sign in"}
      </button>
      {!signup && canReset && <p className="text-center text-[14px]"><Link href="/forgot-password" className="text-ink underline">Forgot your password?</Link></p>}
      {!signup && !canReset && <p className="text-center text-[13px] text-muted">Forgot your password? Continue with Google using the same email, or <Link href="/support" className="text-ink underline">contact support</Link>.</p>}
    </form>
  );
}
