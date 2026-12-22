"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { requestBulkQuote } from "@/app/actions/quote";
import { PACKAGING_LABEL, PACKAGING_TYPES } from "@/server/catalogue/can-config";
import { WhatsAppIcon } from "@/components/store/icons";
import { WHATSAPP_URL } from "@/components/store/site-config";
import { gsap, useSectionMotion } from "./motion";
import { QUOTE_EVENT } from "./collection-client";

type Option = { id: string; name: string };

const field = "peer w-full border-0 border-b border-white/20 bg-transparent px-0 pt-6 pb-2.5 text-[15px] text-white placeholder-transparent outline-none transition-colors focus:border-gold aria-[invalid=true]:border-red-400 [&>option]:bg-coal-800";
const label = "pointer-events-none absolute top-0 left-0 text-[11px] tracking-[0.2em] text-silver-dim uppercase";

function Field({ name, text, error, children }: { name: string; text: string; error?: string | null; children: React.ReactNode }) {
  return (
    <div className="relative">
      {children}
      <label htmlFor={`q-${name}`} className={label}>{text}</label>
      {error && <p id={`q-${name}-err`} className="mt-1.5 text-[12px] text-red-300">{error}</p>}
    </div>
  );
}

const STEPS = ["Choose a product and quantity", "Add your company details", "We reply with a quotation"];

export function BulkOrder({ products }: { products: Option[] }) {
  const root = useRef<HTMLElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [product, setProduct] = useState("");
  const [qty, setQty] = useState("");
  const [packaging, setPackaging] = useState("");
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<{ ok: boolean; message: string; field?: string } | null>(null);

  // "Get a quote" on a product card preselects it here.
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
    gsap.timeline({ scrollTrigger: { trigger: el, start: "top 70%" }, defaults: { ease: "power3.out", duration: 1 } })
      .fromTo(q("[data-left]"), { x: -60, autoAlpha: 0 }, { x: 0, autoAlpha: 1, stagger: 0.1 })
      .fromTo(q("[data-right]"), { x: 60, autoAlpha: 0 }, { x: 0, autoAlpha: 1 }, 0.15);
  });

  const productName = products.find((p) => p.id === product)?.name;
  // WhatsApp message carries only the order details, never the contact details typed into the form.
  const waText = ["Hello Canup, I'd like a bulk quotation.", productName && `Product: ${productName}`, qty && `Quantity: ${qty}`, packaging && `Packaging: ${PACKAGING_LABEL[packaging as keyof typeof PACKAGING_LABEL]}`].filter(Boolean).join("\n");
  const waHref = `${WHATSAPP_URL}?text=${encodeURIComponent(waText)}`;

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    start(async () => {
      const r = await requestBulkQuote(data);
      if (r.ok) {
        setStatus({ ok: true, message: "Thank you. Your request is with our sales team, and we’ll reply with a quotation shortly." });
        form.current?.reset();
        setProduct(""); setQty(""); setPackaging("");
      } else {
        setStatus({ ok: false, message: r.error, field: r.field });
        if (r.field) form.current?.querySelector<HTMLElement>(`[name="${r.field}"]`)?.focus();
      }
    });
  }
  const err = (name: string) => (status && !status.ok && status.field === name ? status.message : null);
  const aria = (name: string) => ({ id: `q-${name}`, name, "aria-invalid": !!err(name), "aria-describedby": err(name) ? `q-${name}-err` : undefined });

  return (
    <section ref={root} id="bulk-order" aria-labelledby="bulk-title" className="brand-pattern scroll-mt-16 light:[--pattern-opacity:0.1] overflow-clip bg-coal py-20 md:py-28">
      <div className="container-page relative grid gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
        <div>
          <p data-fx="eyebrow" className="cine-eyebrow">06 — Bulk ordering</p>
          <h2 id="bulk-title" data-fx="scatter" className="cine-display mt-4 text-[clamp(2rem,4.6vw,4.5rem)] text-white">
            Looking for <span className="text-gold-soft">bulk orders?</span>
          </h2>
          <p data-fx="words" className="mt-6 max-w-[460px] text-[16px] leading-7 text-silver">
            Tell us what you need and how much. Our sales team prepares a quotation for your business, including volume pricing where it applies.
          </p>
          <ol data-left className="mt-10 space-y-4">
            {STEPS.map((s, i) => (
              <li key={s} data-fx="slide" data-from="left" className="flex items-center gap-4 text-[15px] text-white">
                <span className="grid h-9 w-9 shrink-0 place-items-center border border-gold/50 font-mono text-[12px] text-gold-soft">0{i + 1}</span>{s}
              </li>
            ))}
          </ol>
          <a data-left href={waHref} target="_blank" rel="noopener noreferrer" className="mt-10 inline-flex items-center gap-4 border border-white/15 p-4 pr-6 transition-colors hover:border-[#25D366]">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-[#25D366] text-snow"><WhatsAppIcon className="h-5 w-5" /></span>
            <span>
              <span className="block text-[14px] font-semibold tracking-wide text-white">Prefer WhatsApp?</span>
              <span className="text-[13px] text-silver-dim">Send your product and quantity to our sales team</span>
            </span>
          </a>
        </div>

        <form ref={form} data-right onSubmit={submit} noValidate className="border border-white/10 bg-coal-900 p-6 md:p-10">
          <fieldset disabled={pending} className="grid gap-x-8 gap-y-7 sm:grid-cols-2">
            <legend className="mb-8 font-heading text-[20px] font-bold text-white">Request a quotation</legend>
            <Field name="productId" text="Product">
              <select {...aria("productId")} value={product} onChange={(e) => setProduct(e.target.value)} className={field}>
                <option value="">Not sure yet / several products</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
            <Field name="quantity" text="Quantity required *" error={err("quantity")}>
              <input {...aria("quantity")} type="number" inputMode="numeric" min={1} step={1} required placeholder="Quantity" value={qty} onChange={(e) => setQty(e.target.value)} className={field} />
            </Field>
            <Field name="packaging" text="Packaging type">
              <select {...aria("packaging")} value={packaging} onChange={(e) => setPackaging(e.target.value)} className={field}>
                <option value="">No preference</option>
                {PACKAGING_TYPES.map((t) => <option key={t} value={t}>{PACKAGING_LABEL[t]}</option>)}
              </select>
            </Field>
            <Field name="company" text="Company name *" error={err("company")}>
              <input {...aria("company")} autoComplete="organization" required placeholder="Company" className={field} />
            </Field>
            <Field name="name" text="Your name *" error={err("name")}>
              <input {...aria("name")} autoComplete="name" required placeholder="Name" className={field} />
            </Field>
            <Field name="email" text="Work email *" error={err("email")}>
              <input {...aria("email")} type="email" autoComplete="email" required placeholder="Email" className={field} />
            </Field>
            <Field name="phone" text="Mobile number *" error={err("phone")}>
              <input {...aria("phone")} type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} required placeholder="10-digit mobile" className={field} />
            </Field>
            <Field name="city" text="City">
              <input {...aria("city")} autoComplete="address-level2" placeholder="City" className={field} />
            </Field>
            <Field name="gstin" text="GSTIN (optional)" error={err("gstin")}>
              <input {...aria("gstin")} maxLength={15} placeholder="GSTIN" className={`${field} uppercase`} />
            </Field>
            <div className="sm:col-span-2">
              <Field name="message" text="Anything else we should know" error={err("message")}>
                <textarea {...aria("message")} rows={3} placeholder="Message" className={`${field} resize-none`} />
              </Field>
            </div>
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
          </fieldset>

          <div className="mt-9 flex flex-wrap items-center gap-4">
            <button type="submit" disabled={pending} className="cine-btn cine-btn-gold disabled:opacity-60">{pending ? "Sending…" : "Submit quotation request"}</button>
            <a href={waHref} target="_blank" rel="noopener noreferrer" className="cine-btn cine-btn-ghost"><WhatsAppIcon className="h-4 w-4" />WhatsApp sales</a>
          </div>
          <p role="status" aria-live="polite" className={`mt-5 text-[14px] ${status?.ok ? "text-emerald-300" : "text-red-300"}`}>
            {status && (status.ok || !status.field) ? status.message : ""}
          </p>
        </form>
      </div>
    </section>
  );
}
