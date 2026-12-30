"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/components/store/cart-context";
import { createCheckout, getCheckoutQuote, type Quote } from "@/app/actions/checkout";
import { getCartView, type CartLineView } from "@/app/actions/cart";
import { reverseGeocode } from "@/app/actions/location";
import { CountryOptions, PhoneField, splitPhone, toE164 } from "@/components/store/country-phone";
import { addressLines, postalRequired, stateRequired } from "@/lib/countries";
import { areaSummary, deliverableCountries, notServiceableMessage, serviceable, type DeliveryArea } from "@/lib/delivery-area";
import { saveAddressAction } from "@/app/actions/customer/account";
import type { AddressDTO } from "@/server/customer/addresses";
import { formatMoney } from "@/lib/currency";
import { BrandLoader, Busy } from "@/components/loading/brand-loader";

const field = "w-full rounded-md border border-line-strong bg-white px-3 py-2.5 text-[15px] text-ink focus:border-line-strong focus:outline-none focus:ring-2 focus:ring-line-strong/40";
const label = "mb-1 block text-sm font-bold text-ink";

export function CheckoutClient({ customer, addresses, area }: { customer: { name: string; email: string; mobile: string } | null; addresses: AddressDTO[]; area: DeliveryArea }) {
  const { lines, clear } = useCart();
  const router = useRouter();
  const [view, setView] = useState<CartLineView[] | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [methodId, setMethodId] = useState("");
  const def = addresses.find((a) => a.isDefault) ?? addresses[0];
  const [f, setF] = useState({ name: def?.fullName ?? customer?.name ?? "", email: customer?.email ?? "", line1: def?.line1 ?? "", line2: def?.line2 ?? "", landmark: def?.landmark ?? "", city: def?.city ?? "", state: def?.state ?? "", postalCode: def?.postalCode ?? "", country: def?.country ?? "", note: "" });
  const [phone, setPhone] = useState(() => splitPhone(def?.phone ?? customer?.mobile));
  const [picked, setPicked] = useState<string>(def?.id ?? "");
  const [saveIt, setSaveIt] = useState(false);
  const [guest, setGuest] = useState(false); // signed-out visitors choose: sign in, or continue as guest
  const pick = (a: AddressDTO | null) => {
    setPicked(a?.id ?? "");
    if (a) setPhone(splitPhone(a.phone, a.country));
    setF((p) => a ? { ...p, name: a.fullName, line1: a.line1, line2: a.line2, landmark: a.landmark, city: a.city, state: a.state, postalCode: a.postalCode, country: a.country } : { ...p, line1: "", line2: "", landmark: "", city: "", state: "", postalCode: "", country: "" });
  };
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [retry, setRetry] = useState(0);
  const [placed, setPlaced] = useState(false);
  const attempt = useRef<{ sig: string; key: string } | null>(null);
  // A field's error goes away once it is edited; a new country also changes what the state and postal code must be.
  const set = (k: keyof typeof f, v: string) => {
    setF((p) => ({ ...p, [k]: v }));
    setErrors((p) => Object.fromEntries(Object.entries(p).filter(([e]) => !e.endsWith(`.${k}`) && !(k === "country" && /\.(state|postalCode)$/.test(e)))));
  };

  // "Use my current location" fills the address; the customer can change anything afterwards.
  const [geoNote, setGeoNote] = useState("");
  const [locating, setLocating] = useState(false);

  function locate() {
    if (!navigator.geolocation) { setGeoNote("Your browser can't share its location. Please type your address."); return; }
    setLocating(true); setGeoNote("");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const r = await reverseGeocode(pos.coords.latitude, pos.coords.longitude).catch(() => ({ ok: false as const, error: "We couldn't look up your location. Please type your address." }));
        setLocating(false);
        if (!r.ok) { setGeoNote(r.error); return; }
        setPicked("");
        setF((p) => ({ ...p, country: r.country, postalCode: r.postalCode, city: r.city, state: r.state, line1: r.line1 || p.line1, line2: r.area || p.line2 }));
      },
      () => { setLocating(false); setGeoNote("Location permission was denied. Please type your address."); },
      { timeout: 10000, maximumAge: 60000 },
    );
  }

  useEffect(() => {
    let live = true;
    Promise.all([
      getCartView(lines).then((v) => { if (live) setView(v); }),
      getCheckoutQuote(lines, methodId || undefined, f.country || undefined).then((q) => { if (!live) return; setQuote(q); if (q.ok && !q.methods.some((m) => m.id === methodId)) setMethodId(q.methods[0]?.id ?? ""); }),
    ]).then(() => { if (live) setOffline(false); }, () => { if (live) setOffline(true); }); // offline or server error: say so instead of loading for ever
    return () => { live = false; };
  }, [lines, methodId, retry, f.country]);

  const loading = view === null || quote === null;
  const empty = !loading && view.length === 0;
  const inArea = serviceable(area, f.country, f.postalCode);
  const ready = quote?.ok && quote.methods.length > 0 && inArea;

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !ready) return;
    setBusy(true); setMsg(""); setErrors({});
    const payload = {
      lines, shippingMethodId: methodId,
      contact: { name: f.name, phone: toE164(phone), email: f.email },
      address: { line1: f.line1, line2: f.line2, landmark: f.landmark, city: f.city, state: f.state, postalCode: f.postalCode, country: f.country },
      customerNote: f.note,
    };
    // Same details → same key (a retry returns the same order). Anything changed → a new order.
    const sig = JSON.stringify(payload);
    if (attempt.current?.sig !== sig) attempt.current = { sig, key: crypto.randomUUID() };
    // null = the request itself failed. Pressing the button again reuses the same key, so it can never create a second order.
    const res = await createCheckout({ ...payload, idempotencyKey: attempt.current.key }).catch(() => null);
    if (!res) { setBusy(false); setMsg("We couldn't reach the server. Check your connection and try again."); return; }
    if (!res.ok) { setBusy(false); setMsg(res.error); setErrors(res.fields ?? {}); return; }
    // Best-effort: a failure to save the address must never block the order.
    if (customer && saveIt && !picked) void saveAddressAction({ type: "HOME", fullName: f.name, phone: toE164(phone), line1: f.line1, line2: f.line2, landmark: f.landmark, city: f.city, state: f.state, postalCode: f.postalCode, country: f.country, makeDefault: addresses.length === 0 }).catch(() => {});
    setPlaced(true); // keeps the "cart is empty" screen away while the order page opens
    clear();
    router.push(`/order/${res.orderNumber}?t=${encodeURIComponent(res.accessToken)}`);
  }

  if (placed) return <BrandLoader className="py-24 text-heading" />;
  if (empty) {
    return (
      <section className="mx-auto flex w-[90%] flex-col items-center py-24 text-center">
        <h1 className="font-heading text-[32px] text-heading">Your cart is empty</h1>
        <Link href="/shop" className="mt-8 rounded-full bg-accent px-10 py-3 text-snow">Continue shopping</Link>
      </section>
    );
  }
  if (!customer && !guest) {
    return (
      <div className="mx-auto w-[92%] max-w-3xl py-10 md:py-16">
        <h1 className="mb-6 text-center font-heading text-[30px] text-heading md:text-[38px]">Checkout</h1>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <h2 className="font-heading text-xl text-ink">Sign in</h2>
            <p className="mt-1 text-sm text-ink">Use saved addresses, track every order and keep a wishlist.</p>
            <Link href="/login?next=/checkout" className="mt-5 inline-flex w-full items-center justify-center rounded-full bg-accent px-6 py-3 text-snow">Sign in / Sign up</Link>
          </div>
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <h2 className="font-heading text-xl text-ink">Continue as guest</h2>
            <p className="mt-1 text-sm text-ink">No account needed. We&apos;ll give you a private link to track this order.</p>
            <button type="button" onClick={() => setGuest(true)} className="mt-5 inline-flex w-full items-center justify-center rounded-full border border-line-strong px-6 py-3 text-ink hover:bg-surface">Checkout as guest</button>
          </div>
        </div>
      </div>
    );
  }
  const fe = (k: string) => errors[k] && <p role="alert" className="mt-1 text-xs text-red-700">{errors[k]}</p>;

  return (
    <div className="mx-auto w-[92%] max-w-6xl py-8 md:py-12">
      <h1 className="mb-6 text-center font-heading text-[30px] text-heading md:text-[38px]">Checkout</h1>
      <form onSubmit={placeOrder} className="grid gap-8 lg:grid-cols-[1fr_380px]" noValidate>
        <div className="space-y-8">
          <fieldset className="space-y-4 rounded-2xl bg-white p-5 shadow-sm md:p-6 [&>legend+*]:clear-both" disabled={busy}>
            <legend className="float-left mb-4 w-full p-0 font-heading text-xl text-ink">Contact</legend>
            {!customer && <p className="text-sm text-ink">Checking out as a guest. <Link href="/login?next=/checkout" className="underline">Sign in instead</Link></p>}
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className={label} htmlFor="name">Full name</label><input id="name" autoComplete="name" required className={field} value={f.name} onChange={(e) => set("name", e.target.value)} />{fe("contact.name")}</div>
              <div><label className={label} htmlFor="phone">Mobile number</label><PhoneField id="phone" required className={field} value={phone} onChange={(v) => { setPhone(v); setErrors((p) => ({ ...p, "contact.phone": "" })); }} />{fe("contact.phone")}</div>
              <div className="sm:col-span-2"><label className={label} htmlFor="email">Email</label><input id="email" type="email" autoComplete="email" required placeholder="you@example.com" className={field} value={f.email} onChange={(e) => set("email", e.target.value)} /><p className="mt-1 text-xs text-heading">We&apos;ll email your invoice and order status updates here.</p>{fe("contact.email")}</div>
            </div>
          </fieldset>

          <fieldset className="space-y-4 rounded-2xl bg-white p-5 shadow-sm md:p-6 [&>legend+*]:clear-both" disabled={busy}>
            <legend className="float-left mb-4 w-full p-0 font-heading text-xl text-ink">Delivery address</legend>
            {addresses.length > 0 && (
              <div className="space-y-2" role="radiogroup" aria-label="Saved addresses">
                {addresses.map((a) => (
                  <label key={a.id} className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-sm ${picked === a.id ? "border-line-strong bg-surface" : "border-line"}`}>
                    <input type="radio" name="saved" checked={picked === a.id} onChange={() => pick(a)} />
                    <span><b>{a.fullName}</b>{a.isDefault && <span className="ml-2 rounded-full bg-surface px-2 py-0.5 text-xs">Default</span>}<br />{addressLines({ ...a, line2: "", landmark: "" }).join(", ")}</span>
                  </label>
                ))}
                <label className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-sm ${picked === "" ? "border-line-strong bg-surface" : "border-line"}`}><input type="radio" name="saved" checked={picked === ""} onChange={() => pick(null)} /> Use a new address</label>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <button type="button" onClick={locate} disabled={locating} className="inline-flex items-center gap-2 rounded-full border border-line-strong px-4 py-2 text-sm text-ink transition hover:bg-surface disabled:opacity-60">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="8" /></svg>
                  {locating ? <Busy>Finding your location…</Busy> : "Use my current location"}
                </button>
                {geoNote && <p role="status" className="mt-1 text-xs text-amber-800">{geoNote}</p>}
              </div>
              <div className="sm:col-span-2"><label className={label} htmlFor="country">Country</label><select id="country" autoComplete="country" required className={field} value={f.country} onChange={(e) => { const c = e.target.value; set("country", c); if (!phone.number) setPhone(splitPhone("", c)); }}><CountryOptions countries={deliverableCountries(area)} /></select>{fe("address.country")}</div>
              <div className="sm:col-span-2"><label className={label} htmlFor="line1">Address</label><input id="line1" autoComplete="address-line1" placeholder="House number, building, street" required className={field} value={f.line1} onChange={(e) => set("line1", e.target.value)} />{fe("address.line1")}</div>
              <div><label className={label} htmlFor="line2">Apartment, suite, area <span className="font-normal text-heading">(optional)</span></label><input id="line2" autoComplete="address-line2" className={field} value={f.line2} onChange={(e) => set("line2", e.target.value)} /></div>
              <div><label className={label} htmlFor="landmark">Landmark <span className="font-normal text-heading">(optional)</span></label><input id="landmark" className={field} value={f.landmark} onChange={(e) => set("landmark", e.target.value)} /></div>
              <div><label className={label} htmlFor="city">City</label><input id="city" autoComplete="address-level2" required className={field} value={f.city} onChange={(e) => set("city", e.target.value)} />{fe("address.city")}</div>
              <div><label className={label} htmlFor="state">State / province / region {!stateRequired(f.country) && <span className="font-normal text-heading">(optional)</span>}</label><input id="state" autoComplete="address-level1" required={stateRequired(f.country)} maxLength={80} className={field} value={f.state} onChange={(e) => set("state", e.target.value)} />{fe("address.state")}</div>
              <div><label className={label} htmlFor="postal">Postal / ZIP code {!postalRequired(f.country) && <span className="font-normal text-heading">(optional)</span>}</label><input id="postal" autoComplete="postal-code" required={postalRequired(f.country)} maxLength={12} className={field} value={f.postalCode} onChange={(e) => set("postalCode", e.target.value)} />{fe("address.postalCode")}</div>
              {customer && !picked && <label className="flex items-center gap-2 text-sm text-ink sm:col-span-2"><input type="checkbox" checked={saveIt} onChange={(e) => setSaveIt(e.target.checked)} /> Save this address to my account</label>}
              <div><label className={label} htmlFor="note">Delivery note <span className="font-normal text-heading">(optional)</span></label><input id="note" maxLength={300} className={field} value={f.note} onChange={(e) => set("note", e.target.value)} /></div>
            </div>
            {inArea ? <p className="text-xs text-heading">{areaSummary(area)}</p> : <p role="alert" className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">{notServiceableMessage(area)}</p>}
          </fieldset>

          {/* Delivery method picker removed: the first active method is applied automatically (see methodId). */}
          {quote?.ok && quote.methods.length === 0 && <p role="alert" className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">{f.country ? "We don’t have a delivery option for this address yet." : "Delivery isn’t set up yet, so orders can’t be placed right now."} Please <Link href="/contact" className="underline">contact us</Link>.</p>}
          {fe("shippingMethodId")}

          <section aria-labelledby="pay-h" className="rounded-2xl bg-white p-5 shadow-sm md:p-6">
            <h2 id="pay-h" className="mb-4 font-heading text-xl text-ink">Payment</h2>
            <div className="rounded-lg border border-line-strong bg-surface p-4 text-sm text-ink">
              <p className="font-bold">Cash on delivery</p>
              <p className="mt-1">Pay{quote?.ok ? ` ${formatMoney(quote.total)}` : ""} in cash when your order arrives. Nothing to pay now.</p>
            </div>
          </section>
        </div>

        <aside className="h-fit space-y-4 rounded-2xl bg-white p-5 shadow-sm md:p-6 lg:sticky lg:top-28">
          <h2 className="font-heading text-xl text-ink">Order summary</h2>
          {loading && offline ? (
            <div role="alert" className="py-4 text-center text-sm text-ink">
              <p>We couldn’t load your order. Check your connection and try again.</p>
              <button type="button" onClick={() => { setOffline(false); setRetry((n) => n + 1); }} className="mt-3 rounded-full border border-line-strong px-5 py-2 font-semibold">Try again</button>
            </div>
          ) : loading ? <BrandLoader className="py-6 text-heading" /> : (
            <ul className="divide-y divide-line">
              {view.map((l) => (
                <li key={l.variantId} className="flex justify-between gap-3 py-2.5 text-sm"><span>{l.name} <span className="text-heading">· {l.label} × {l.paidQty}{l.freeQty > 0 && ` + ${l.freeQty} free`}</span>{l.freeQty > 0 && <span className="block text-xs text-[#2e7d32]">{l.offerLabel} – you saved {formatMoney(l.saved)}</span>}{!l.inStock && <span className="ml-1 text-red-700">(out of stock)</span>}</span><span className="font-bold">{formatMoney(l.lineTotal)}</span></li>
              ))}
            </ul>
          )}
          {quote && !quote.ok && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{quote.error} <Link href="/shop" className="underline">Back to shop</Link></p>}
          {quote?.ok && (
            <dl className="space-y-1.5 border-t border-line pt-3 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatMoney(quote.subtotal)}</dd></div>
              <div className="flex justify-between"><dt>Delivery</dt><dd>{quote.shipping === 0 ? "Free" : formatMoney(quote.shipping)}</dd></div>
              <div className="flex justify-between border-t border-line pt-2 text-base font-bold text-ink"><dt>Total</dt><dd>{formatMoney(quote.total)}</dd></div>
            </dl>
          )}
          {msg && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{msg}</p>}
          <button type="submit" disabled={busy || !ready || loading} className="w-full rounded-full bg-navy py-3 text-lg text-white transition hover:bg-navy disabled:cursor-not-allowed disabled:bg-gray-300">
            {busy ? <Busy>Placing order…</Busy> : "Place order"}
          </button>
          <p className="text-center text-xs text-heading">Pay in cash on delivery. Prices are in US dollars.</p>
        </aside>
      </form>
    </div>
  );
}
