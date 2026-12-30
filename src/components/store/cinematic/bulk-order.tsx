"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import type { CountryCode } from "libphonenumber-js/max";
import { abnError, checkPhone, emailError, emailSuggestion } from "@/lib/validate";
import { PhoneInput } from "./phone-field";
import { requestBulkQuote } from "@/app/actions/quote";
import { ENQUIRY_TYPES, ENQUIRY_TYPE_LABEL, type EnquiryType } from "@/lib/enquiry";
import { ChevronDown, WhatsAppIcon } from "@/components/store/icons";
import { WHATSAPP_URL } from "@/components/store/site-config";
import { gsap, useSectionMotion } from "./motion";
import { QUOTE_EVENT } from "./collection-client";
import { Busy } from "@/components/loading/brand-loader";

type Option = { id: string; name: string };

const select = "appearance-none rounded-none pr-7 cursor-pointer";
const field = "peer w-full border-0 border-b border-white/20 bg-transparent px-0 pt-6 pb-2.5 text-[15px] text-white placeholder-transparent outline-none transition-colors focus:border-gold aria-[invalid=true]:border-red-400 [&>option]:bg-coal-800";
const label = "pointer-events-none absolute top-0 left-0 text-[11px] tracking-[0.2em] text-silver-dim uppercase";

function Field({ name, text, error, children }: { name: string; text: string; error?: string | null; children: React.ReactNode }) {
  return (
    <div className="relative">
      {children}
      <label htmlFor={`q-${name}`} className={label}>{text}</label>
      {error && <p id={`q-${name}-err`} className="mt-1.5 text-[12px] text-red-300 light:text-red-700">{error}</p>}
    </div>
  );
}


export function BulkOrder({ products }: { products: Option[] }) {
  const root = useRef<HTMLElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [product, setProduct] = useState("");
  const [qty, setQty] = useState("");
  const [type, setType] = useState<EnquiryType>("general");
  const [pending, start] = useTransition();
  const [country, setCountry] = useState<CountryCode>("AU") /* default country code: Australia */;
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [status, setStatus] = useState<{ ok: boolean; message: string; field?: string } | null>(null);

  // Other pages open the form on a type of enquiry: /?type=custom#bulk-order.
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("type");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of the URL after hydration
    if (t && (ENQUIRY_TYPES as readonly string[]).includes(t)) setType(t as EnquiryType);
  }, []);

  // "Enquire" on a product card preselects it here.
  useEffect(() => {
    const onPick = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (products.some((p) => p.id === id)) setProduct(id);
      setStatus(null);
    };
    window.addEventListener(QUOTE_EVENT, onPick);
    return () => window.removeEventListener(QUOTE_EVENT, onPick);
  }, [products]);

  useSectionMotion(root, ({ motion }, el) => {
    if (!motion) return;
    const q = gsap.utils.selector(el);
    gsap.fromTo(q("[data-right]"), { y: 48, autoAlpha: 0 }, { y: 0, autoAlpha: 1, ease: "power3.out", duration: 1, scrollTrigger: { trigger: q("[data-right]")[0], start: "top 85%" } });
  });

  const productName = products.find((p) => p.id === product)?.name;
  // WhatsApp message carries only the order details, never the contact details typed into the form.
  const waText = ["Hello Canup, I have an enquiry.", `Type of enquiry: ${ENQUIRY_TYPE_LABEL[type]}`, productName && `Product: ${productName}`, qty && `Quantity: ${qty}`].filter(Boolean).join("\n");
  const waHref = WHATSAPP_URL && `${WHATSAPP_URL}?text=${encodeURIComponent(waText)}`;

  /** The message for one of the checked fields, or null when its value is fine. */
  const check = (name: string, value: string, c: CountryCode = country) => {
    if (name === "name") return value.trim() ? null : "Enter your name.";
    if (name === "email") return emailError(value);
    if (name === "abn") return abnError(value);
    if (name === "phone") { const r = checkPhone(value, c); return r.ok ? null : r.error; }
    if (name === "message") return value.trim().length >= 5 ? null : "Tell us how we can help.";
    return null;
  };
  // Errors appear on leaving a filled field or on submit, and update while the visitor corrects them.
  const onBlurField = (e: { target: { name: string; value: string } }) => {
    const { name, value } = e.target;
    if (value.trim()) setErrors((x) => ({ ...x, [name]: check(name, value) }));
  };
  const revalidate = (name: string, value: string, c?: CountryCode) => setErrors((x) => (x[name] ? { ...x, [name]: check(name, value, c) } : x));
  const suggestion = emailSuggestion(email);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const found = Object.fromEntries(["name", "email", "phone", "abn", "message"].map((n) => [n, check(n, String(data[n] ?? ""))]));
    setErrors(found);
    setStatus(null);
    const first = Object.keys(found).find((n) => found[n]);
    if (first) { form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus(); return; }
    start(async () => {
      const r = await requestBulkQuote(data);
      if (r.ok) {
        setStatus({ ok: true, message: "Thank you. Your enquiry is with our team, and we’ll get back to you shortly." });
        form.current?.reset();
        setProduct(""); setQty(""); setType("general"); setPhone(""); setEmail(""); setErrors({});
      } else {
        setStatus({ ok: false, message: r.error, field: r.field });
        if (r.field) setErrors((x) => ({ ...x, [r.field!]: r.error }));
        if (r.field) form.current?.querySelector<HTMLElement>(`[name="${r.field}"]`)?.focus();
      }
    });
  }
  const err = (name: string) => errors[name] ?? (status && !status.ok && status.field === name && errors[name] === undefined ? status.message : null);
  const aria = (name: string) => ({ id: `q-${name}`, name, "aria-invalid": !!err(name), "aria-describedby": err(name) ? `q-${name}-err` : undefined });

  return (
    <section ref={root} id="bulk-order" aria-labelledby="bulk-title" className="brand-pattern scroll-mt-16 light:[--pattern-opacity:0.1] overflow-clip bg-coal py-20 md:py-28">
      <div className="container-page relative">
        {/* Headline over the whole section */}
        <header className="mx-auto max-w-[900px] text-center">
          <p data-fx="eyebrow" className="cine-eyebrow">06 — Let’s talk</p>
          <h2 id="bulk-title" data-fx="scatter" className="cine-display mt-4 text-[clamp(2rem,6.4vw,5rem)] text-balance text-white">
            <span className="block">Let’s build better</span>
            <span className="block text-gold-soft">packaging together.</span>
          </h2>
          <p data-fx="words" className="mx-auto mt-5 max-w-[520px] text-[15px] leading-7 text-silver md:mt-6 md:text-[17px]">
            Discover the right sealing solution for your packaging business. Send us your enquiry and our team will get back to you.
          </p>
        </header>

        <form ref={form} data-right onSubmit={submit} noValidate className="mx-auto mt-10 w-full max-w-[880px] rounded-[10px] border border-white/10 bg-coal-900 p-5 sm:p-8 md:mt-14 md:p-12">
          <fieldset disabled={pending} className="grid gap-x-8 gap-y-7 sm:grid-cols-2">
            <legend className="mb-8 w-full text-center font-heading text-[22px] font-bold text-white">General enquiry</legend>
            <Field name="type" text="Type of enquiry">
              <div className="relative">
                <select {...aria("type")} value={type} onChange={(e) => setType(e.target.value as EnquiryType)} className={`${field} ${select}`}>
                  {ENQUIRY_TYPES.map((t) => <option key={t} value={t}>{ENQUIRY_TYPE_LABEL[t]}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-0 bottom-3 h-4 w-4 text-silver-dim" />
              </div>
            </Field>
            <Field name="productId" text="Product (optional)">
              <div className="relative">
                <select {...aria("productId")} value={product} onChange={(e) => setProduct(e.target.value)} className={`${field} ${select}`}>
                  <option value="">Not sure yet / several products</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-0 bottom-3 h-4 w-4 text-silver-dim" />
              </div>
            </Field>
            <Field name="name" text="Your name *" error={err("name")}>
              <input {...aria("name")} autoComplete="name" required placeholder="Name" className={field} onBlur={onBlurField} onChange={(e) => revalidate("name", e.target.value)} />
            </Field>
            <Field name="email" text="Email *" error={err("email")}>
              <input {...aria("email")} type="email" autoComplete="email" required maxLength={254} placeholder="Email" className={field} value={email} onBlur={onBlurField} onChange={(e) => { setEmail(e.target.value); revalidate("email", e.target.value); }} />
              {suggestion && (
                <p className="mt-1.5 text-[12px] text-silver">Did you mean <button type="button" className="font-semibold text-gold-soft underline" onClick={() => { setEmail(suggestion); revalidate("email", suggestion); }}>{suggestion}</button>?</p>
              )}
            </Field>
            <Field name="phone" text="Phone number *" error={err("phone")}>
              <PhoneInput {...aria("phone")} required placeholder="Phone number" className={field} onBlur={onBlurField}
                country={country} onCountry={(c) => { setCountry(c); revalidate("phone", phone, c); }}
                value={phone} onValue={(v) => { setPhone(v); revalidate("phone", v); }} />
            </Field>
            <Field name="company" text="Company (optional)">
              <input {...aria("company")} autoComplete="organization" placeholder="Company" className={field} />
            </Field>
            <Field name="abn" text="ABN (optional)" error={err("abn")}>
              <input {...aria("abn")} inputMode="numeric" autoComplete="off" maxLength={20} placeholder="ABN" className={field} onBlur={onBlurField} onChange={(e) => revalidate("abn", e.target.value)} />
            </Field>
            <Field name="quantity" text="Quantity (optional)" error={err("quantity")}>
              <input {...aria("quantity")} type="number" inputMode="numeric" min={1} step={1} placeholder="Quantity" value={qty} onChange={(e) => setQty(e.target.value)} className={field} />
            </Field>
            <div className="sm:col-span-2">
              <Field name="city" text="City / country (optional)">
                <input {...aria("city")} autoComplete="address-level2" placeholder="City" className={field} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field name="message" text="How can we help? *" error={err("message")}>
                <textarea {...aria("message")} rows={3} required placeholder="Message" className={`${field} resize-none`} onBlur={onBlurField} onChange={(e) => revalidate("message", e.target.value)} />
              </Field>
            </div>
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
          </fieldset>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-center sm:gap-4">
            <button type="submit" disabled={pending} className="cine-btn cine-btn-gold disabled:opacity-60">{pending ? <Busy>Sending…</Busy> : "Send enquiry"}</button>
            {waHref && <a href={waHref} target="_blank" rel="noopener noreferrer" className="cine-btn cine-btn-ghost"><WhatsAppIcon className="h-4 w-4" />WhatsApp us</a>}
          </div>
          <p role="status" aria-live="polite" className={`mt-5 text-center text-[14px] ${status?.ok ? "text-emerald-300 light:text-emerald-700" : "text-red-300 light:text-red-700"}`}>
            {status && (status.ok || !status.field) ? status.message : ""}
          </p>
        </form>
      </div>
    </section>
  );
}
