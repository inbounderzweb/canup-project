"use client";

import { useState, useTransition } from "react";
import { changePasswordAction } from "@/app/actions/customer/auth";
import { Busy } from "@/components/loading/brand-loader";
import { passwordError } from "@/lib/validate";
import { useToast } from "./toast";
import { btnPrimary, field } from "./ui";

/** Change the password, or set the first one on an account created with Google. */
export function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [has, setHas] = useState(hasPassword);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <form className="grid gap-3 sm:grid-cols-2" noValidate onSubmit={(e) => {
      e.preventDefault();
      const bad = has && !current ? "Enter your current password." : passwordError(next);
      setError(bad);
      if (bad) return;
      start(async () => {
        const r = await changePasswordAction(current, next);
        if (r.ok) { toast("ok", r.message); setCurrent(""); setNext(""); setHas(true); } else setError(r.error);
      });
    }}>
      {has && <label className="block text-sm text-ink">Current password<input type="password" autoComplete="current-password" maxLength={200} value={current} onChange={(e) => setCurrent(e.target.value)} className={`${field} mt-1`} /></label>}
      <label className="block text-sm text-ink">New password<input type="password" autoComplete="new-password" maxLength={200} value={next} onChange={(e) => setNext(e.target.value)} className={`${field} mt-1`} /></label>
      {error && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{error}</p>}
      <div className="sm:col-span-2"><button className={btnPrimary} disabled={pending}>{pending ? <Busy>Saving…</Busy> : has ? "Change password" : "Set password"}</button></div>
    </form>
  );
}
