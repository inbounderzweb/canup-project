"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveDeliveryArea } from "@/app/actions/admin/delivery";
import { COUNTRIES } from "@/lib/countries";
import { areaSummary, type DeliveryArea } from "@/lib/delivery-area";
import { Card, Field, Notice, button, inputCls } from "./ui";
import { Busy } from "@/components/loading/brand-loader";

const MODES: { value: DeliveryArea["mode"]; label: string; hint: string }[] = [
  { value: "WORLDWIDE", label: "Worldwide", hint: "Every country." },
  { value: "COUNTRIES", label: "Selected countries only", hint: "Deliver only to the countries you tick." },
  { value: "EXCLUDE", label: "Worldwide except some countries", hint: "Tick the countries you do NOT deliver to." },
  { value: "POSTAL", label: "Selected postal codes only", hint: "Postal codes inside one country. A short entry covers every code that starts with it." },
];

export function DeliveryAreaForm({ area, canWrite }: { area: DeliveryArea; canWrite: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState(area.mode);
  const [countries, setCountries] = useState(new Set(area.countries));
  const [postalCountry, setPostalCountry] = useState(area.postalCountry);
  const [find, setFind] = useState("");
  const [codes, setCodes] = useState(area.postalCodes.join(", "));
  const [message, setMessage] = useState(area.message);
  const [msg, setMsg] = useState<{ tone: "ok" | "danger"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const toggle = (s: string) => setCountries((p) => { const n = new Set(p); if (n.has(s)) n.delete(s); else n.add(s); return n; });
  const showCountries = mode === "COUNTRIES" || mode === "EXCLUDE";

  return (
    <Card title="Delivery area">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setMsg(null); start(async () => { const r = await saveDeliveryArea({ mode, countries: [...countries], postalCountry, postalCodes: codes, message }); setMsg(r.ok ? { tone: "ok", text: "Saved. Checkout now uses this delivery area." } : { tone: "danger", text: r.error }); if (r.ok) router.refresh(); }); }}>
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <div className="space-y-2" role="radiogroup" aria-label="Delivery area">
          {MODES.map((m) => (
            <label key={m.value} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${mode === m.value ? "border-a-accent bg-a-raised" : "border-a-border"}`}>
              <input type="radio" name="mode" className="mt-1" checked={mode === m.value} disabled={!canWrite} onChange={() => setMode(m.value)} />
              <span><b className="font-medium">{m.label}</b><span className="block text-xs text-a-muted">{m.hint}</span></span>
            </label>
          ))}
        </div>
        {showCountries && (
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-a-muted">
              <input type="search" aria-label="Find a country" placeholder="Find a country" className={`${inputCls} max-w-xs`} value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />
              <span>{countries.size} selected{canWrite && countries.size > 0 && <> · <button type="button" className="underline" onClick={() => setCountries(new Set())}>Clear</button></>}</span>
            </div>
            <div className="grid max-h-72 gap-1 overflow-y-auto rounded-lg border border-a-border p-3 sm:grid-cols-2 lg:grid-cols-3">
              {COUNTRIES.filter((c) => c.name.toLowerCase().includes(find.trim().toLowerCase())).map((c) => <label key={c.code} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={countries.has(c.code)} disabled={!canWrite} onChange={() => toggle(c.code)} />{c.name}</label>)}
            </div>
          </div>
        )}
        {mode === "POSTAL" && (
          <div className="grid gap-4 sm:grid-cols-[16rem_1fr]">
            <Field label="Country" htmlFor="postal-country"><select id="postal-country" className={inputCls} value={postalCountry} disabled={!canWrite} onChange={(e) => setPostalCountry(e.target.value)}><option value="">Select country</option>{COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></Field>
            <Field label="Postal codes" htmlFor="postal-codes" hint="Separate with commas or new lines."><textarea id="postal-codes" rows={5} className={inputCls} value={codes} disabled={!canWrite} onChange={(e) => setCodes(e.target.value)} placeholder="2000, 2010, 30" /></Field>
          </div>
        )}
        <Field label="Message for customers outside the area" htmlFor="msg" hint="Optional. Shown at checkout instead of the default."><input id="msg" className={inputCls} value={message} maxLength={200} disabled={!canWrite} onChange={(e) => setMessage(e.target.value)} placeholder="Sorry, we don't deliver to this location yet." /></Field>
        <p className="text-xs text-a-muted">Currently live: {areaSummary(area)}</p>
        {canWrite && <button type="submit" disabled={pending} className={button("primary")}>{pending ? <Busy>Saving…</Busy> : "Save delivery area"}</button>}
      </form>
    </Card>
  );
}
