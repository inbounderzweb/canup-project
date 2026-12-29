"use client";

import { useState, useTransition } from "react";
import { sendContactMessage, type ContactResult } from "@/app/actions/contact";
import { Busy } from "@/components/loading/brand-loader";

const input = "h-12 w-full border border-line bg-white px-4 text-[15px] text-ink placeholder:text-muted focus:border-navy focus:outline-none";
const label = "text-[14px] font-semibold text-ink";
const empty = { first: "", last: "", email: "", phone: "", comment: "", website: "" };

export function ContactForm() {
  const [f, setF] = useState(empty);
  const [res, setRes] = useState<ContactResult | null>(null);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <form
      className="w-full"
      onSubmit={(e) => {
        e.preventDefault();
        setRes(null);
        start(async () => {
          const r = await sendContactMessage({ ...f, phone: f.phone.replace(/\s+/g, "") });
          setRes(r);
          if (r.ok) setF(empty);
        });
      }}
    >
      {res && (
        <p role={res.ok ? "status" : "alert"} className={`mb-4 px-4 py-3 text-sm ${res.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900"}`}>
          {res.ok ? "Thank you! Your message has been sent. We'll get back to you soon." : res.error}
        </p>
      )}
      {/* Honeypot: hidden from people, bots tend to fill it in. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={f.website} onChange={set("website")} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1"><label htmlFor="first" className={label}>First Name *</label><input id="first" required placeholder="First Name" className={input} value={f.first} onChange={set("first")} autoComplete="given-name" /></div>
        <div className="flex flex-col gap-1"><label htmlFor="last" className={label}>Second Name</label><input id="last" placeholder="Second Name" className={input} value={f.last} onChange={set("last")} autoComplete="family-name" /></div>
        <div className="flex flex-col gap-1"><label htmlFor="email" className={label}>Email *</label><input id="email" type="email" required placeholder="sample@gmail.com" className={input} value={f.email} onChange={set("email")} autoComplete="email" /></div>
        <div className="flex flex-col gap-1">
          <label htmlFor="phone" className={label}>Phone Number</label>
          <div className="flex h-12 w-full items-center overflow-hidden border border-line bg-white focus-within:border-navy">
            <span className="pr-2 pl-4 text-[15px] text-body">+91</span>
            <div className="mx-1 h-6 w-px bg-line" />
            <input id="phone" type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} title="10-digit Indian mobile number" placeholder="0000 000 000"
              className="h-full flex-1 px-2 text-[15px] focus:outline-none" value={f.phone} onChange={set("phone")} autoComplete="tel-national" />
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-1"><label htmlFor="comment" className={label}>Comment *</label><textarea id="comment" required rows={4} placeholder="Comment" className={`${input} h-auto resize-none py-3`} value={f.comment} onChange={set("comment")} /></div>
      <button type="submit" disabled={pending} className="btn btn-accent mt-6 w-full sm:w-auto sm:px-14">{pending ? <Busy>Sending…</Busy> : "Send Message"}</button>
    </form>
  );
}
