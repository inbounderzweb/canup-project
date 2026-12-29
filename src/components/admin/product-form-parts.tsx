"use client";

import { useRef, useState, type ReactNode } from "react";
import { Badge, Field, Icon, button, inputCls } from "./ui";
import { MediaPicker } from "./media/media-picker";
import { uploadFiles, type UploadItem } from "./media/upload";
import { thumb } from "@/lib/cloudinary-loader";
import { CAN_TYPES, UNIT_LABEL, tierProblems, unitPriceForQty, STOCK_STATUS, type Tier } from "@/server/catalogue/can-config";
import type { ProductFormData, TierForm, VariantForm } from "@/server/admin/product-form-types";
import { formatMoney } from "@/lib/currency";
import { Busy } from "@/components/loading/brand-loader";

/** A plain amount typed in the form (whole dollars, may have cents) as a price label. */
export const formatUnits = (dollars: number) => formatMoney(Math.round(dollars * 100));

/** Collapsible section. Stays mounted when closed so field state and validation survive. */
export function Section({ id, title, description, errors = 0, defaultOpen = true, children }: { id: string; title: string; description?: string; errors?: number; defaultOpen?: boolean; children: ReactNode }) {
  const [userOpen, setOpen] = useState(defaultOpen);
  const open = userOpen || errors > 0; // a section with problems can never stay collapsed
  return (
    <section id={id} className="rounded-xl border border-a-border bg-a-surface">
      <button type="button" aria-expanded={open} aria-controls={`${id}-body`} onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left">
        <span>
          <span className="block text-sm font-semibold text-a-fg">{title}</span>
          {description && <span className="block text-xs text-a-muted">{description}</span>}
        </span>
        <span className="flex items-center gap-2">
          {errors > 0 && <Badge tone="danger">{errors} {errors === 1 ? "issue" : "issues"}</Badge>}
          <span aria-hidden className={`text-a-muted transition ${open ? "rotate-180" : ""}`}>▾</span>
        </span>
      </button>
      <div id={`${id}-body`} hidden={!open} className="border-t border-a-border p-4">{children}</div>
    </section>
  );
}

/** Numeric input that allows empty (undefined) and never coerces "" to 0. */
export function NumInput({ value, onChange, min = 0, step = 1, placeholder, disabled, id, className = "", "aria-label": aria }: { value: number | undefined | null; onChange: (v: number | undefined) => void; min?: number; step?: number | string; placeholder?: string; disabled?: boolean; id?: string; className?: string; "aria-label"?: string }) {
  return (
    <input id={id} aria-label={aria} type="number" inputMode="decimal" min={min} step={step} placeholder={placeholder} disabled={disabled} value={value ?? ""} className={`${inputCls} ${className}`}
      onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))} />
  );
}

export function YesNo({ label, value, onChange, disabled, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean; hint?: string }) {
  return (
    <label className="flex items-start gap-2.5 rounded-lg border border-a-border px-3 py-2 text-sm">
      <input type="checkbox" role="switch" checked={value} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-0.5" />
      <span><span className="font-medium text-a-fg">{label}</span>{hint && <span className="block text-xs text-a-muted">{hint}</span>}</span>
    </label>
  );
}

/** Comma/Enter separated chips. */
export function ChipInput({ value, onChange, disabled, placeholder, id }: { value: string[]; onChange: (v: string[]) => void; disabled?: boolean; placeholder?: string; id?: string }) {
  const [draft, setDraft] = useState("");
  const add = (raw: string) => {
    const parts = raw.split(",").map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return;
    onChange([...value, ...parts.filter((p) => !value.some((v) => v.toLowerCase() === p.toLowerCase()))]); setDraft("");
  };
  return (
    <div className="space-y-2">
      <input id={id} value={draft} disabled={disabled} placeholder={placeholder ?? "Type and press Enter"} className={inputCls} onChange={(e) => (e.target.value.endsWith(",") ? add(e.target.value) : setDraft(e.target.value))}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(draft); } }} onBlur={() => add(draft)} />
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((t) => (
            <li key={t} className="inline-flex items-center gap-1 rounded-full border border-a-border bg-a-raised px-2.5 py-0.5 text-xs">{t}
              {!disabled && <button type="button" aria-label={`Remove ${t}`} onClick={() => onChange(value.filter((x) => x !== t))} className="text-a-muted hover:text-a-danger">×</button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Bulk pricing tier editor. Prices/qty are plain numbers in dollars; validation messages render next to each row. */
export function TierEditor({ tiers, onChange, basePrice, moq, disabled, serverErrors }: { tiers: TierForm[]; onChange: (t: TierForm[]) => void; basePrice: number; moq: number; disabled?: boolean; serverErrors?: Record<string, string> }) {
  const problems = tierProblems(tiers as Tier[], { moq, basePrice: basePrice > 0 ? basePrice : undefined });
  const msgs = (i: number) => problems.filter((p) => p.index === i).map((p) => p.message);
  const patch = (i: number, p: Partial<TierForm>) => onChange(tiers.map((t, j) => (j === i ? { ...t, ...p } : t)));
  const addTier = () => {
    const last = [...tiers].sort((a, b) => a.minQty - b.minQty).at(-1);
    onChange([...tiers.map((t) => (t === last && t.maxQty == null ? { ...t, maxQty: t.minQty * 2 - 1 } : t)), { minQty: last ? (last.maxQty ?? last.minQty * 2 - 1) + 1 : Math.max(moq, 1), maxQty: null, price: last ? last.price : basePrice }]);
  };
  return (
    <div className="space-y-2">
      {tiers.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead className="text-left text-xs text-a-muted"><tr><th className="pb-1 pr-2 font-medium">From qty</th><th className="pb-1 pr-2 font-medium">To qty <span className="font-normal">(blank = and above)</span></th><th className="pb-1 pr-2 font-medium">Price / unit ($)</th><th /></tr></thead>
            <tbody>
              {tiers.map((t, i) => (
                <tr key={i} className="align-top">
                  <td className="py-1 pr-2"><NumInput aria-label={`Tier ${i + 1} from quantity`} min={1} value={t.minQty} disabled={disabled} onChange={(v) => patch(i, { minQty: v ?? 0 })} /></td>
                  <td className="py-1 pr-2"><NumInput aria-label={`Tier ${i + 1} to quantity`} min={1} value={t.maxQty} placeholder="No limit" disabled={disabled} onChange={(v) => patch(i, { maxQty: v ?? null })} /></td>
                  <td className="py-1 pr-2"><NumInput aria-label={`Tier ${i + 1} price per unit`} step="0.01" value={t.price} disabled={disabled} onChange={(v) => patch(i, { price: v ?? 0 })} />
                    {msgs(i).map((m) => <p key={m} role="alert" className="mt-1 text-xs text-a-danger">{m}</p>)}
                    {serverErrors?.[String(i)] && !msgs(i).length && <p role="alert" className="mt-1 text-xs text-a-danger">{serverErrors[String(i)]}</p>}
                  </td>
                  <td className="py-1">{!disabled && <button type="button" aria-label={`Remove tier ${i + 1}`} onClick={() => onChange(tiers.filter((_, j) => j !== i))} className="rounded border border-a-danger/40 p-2 text-a-danger"><Icon name="trash" className="h-3.5 w-3.5" /></button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!disabled && <button type="button" onClick={addTier} className={button("secondary")}><Icon name="plus" className="h-4 w-4" />Add pricing tier</button>}
      {tiers.length === 0 && <p className="text-xs text-a-muted">No tiers: every quantity is charged the standard wholesale price.</p>}
    </div>
  );
}

// ── Images ──────────────────────────────────────────────────────────────────
export type Img = { key: string; kind: "existing" | "media"; refId: string; url: string; alt: string };
const SLOT_LABELS = ["Main image", "Front view", "Side view", "Top / lid view"];
const slotLabel = (i: number) => SLOT_LABELS[i] ?? `Image ${i + 1}`;

export function ImageManager({ images, setImages, readOnly, canWriteMedia, error }: { images: Img[]; setImages: (f: (cur: Img[]) => Img[]) => void; readOnly: boolean; canWriteMedia: boolean; error?: string }) {
  const [picker, setPicker] = useState<{ replace: number | null } | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [uploads, setUploads] = useState<Record<string, UploadItem>>({});
  const [note, setNote] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const replaceRef = useRef<{ idx: number | null }>({ idx: null });

  const toImg = (m: { id: string; url: string; alt: string }): Img => ({ key: `m-${m.id}`, kind: "media", refId: m.id, url: m.url, alt: m.alt });

  async function upload(files: File[], replace: number | null) {
    if (!files.length) return;
    const use = replace == null ? files : files.slice(0, 1);
    setNote(null);
    const keys = use.map((f, i) => `${Date.now()}-${i}-${f.name}`);
    setUploads(Object.fromEntries(use.map((f, i) => [keys[i], { key: keys[i], name: f.name, status: "queued" as const }])));
    const done = await uploadFiles(use, "products", (k, p) => setUploads((u) => ({ ...u, [k]: { ...u[k], ...p } })), keys);
    setImages((cur) => place(cur, done.map(toImg), replace));
    setTimeout(() => setUploads((u) => Object.fromEntries(Object.entries(u).filter(([, v]) => v.status === "error"))), 2500);
  }

  /** Insert/replace and never exceed the cap or duplicate an image. */
  function place(cur: Img[], add: Img[], replace: number | null): Img[] {
    const fresh = add.filter((a) => !cur.some((c) => c.url === a.url));
    if (replace != null && fresh[0]) return cur.map((c, i) => (i === replace ? { ...fresh[0], alt: c.alt || fresh[0].alt } : c));
    return [...cur, ...fresh];
  }

  const reorder = (from: number, to: number) => setImages((cur) => { if (from === to) return cur; const c = [...cur]; const [m] = c.splice(from, 1); c.splice(to, 0, m); return c; });
  const busy = Object.values(uploads).some((u) => u.status === "queued" || u.status === "uploading");
  const canAdd = !readOnly;

  return (
    <div className="space-y-3">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Product images">
        {Array.from({ length: readOnly ? images.length : images.length + 1 }, (_, i) => {
          const img = images[i];
          return (
            <li key={img?.key ?? `slot-${i}`}
              draggable={!!img && !readOnly} onDragStart={() => setDrag(i)} onDragEnd={() => { setDrag(null); setOver(null); }}
              onDragOver={(e) => { if (drag != null && img) { e.preventDefault(); setOver(i); } else if (!img && canAdd) e.preventDefault(); }}
              onDrop={(e) => {
                e.preventDefault();
                if (drag != null && img) reorder(drag, i);
                else if (e.dataTransfer.files.length) void upload([...e.dataTransfer.files], img ? i : null);
                setDrag(null); setOver(null);
              }}
              className={`space-y-1.5 rounded-lg border bg-a-raised p-2 ${over === i && drag !== i ? "border-a-accent ring-2 ring-a-accent/30" : "border-a-border"} ${drag === i ? "opacity-50" : ""}`}>
              <p className="text-[11px] font-medium text-a-muted">{slotLabel(i)}{i === 0 && " · primary"}</p>
              {img ? (
                <div className="relative cursor-grab active:cursor-grabbing">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumb(img.url, 280)} alt={img.alt || slotLabel(i)} width={280} height={280} loading="lazy" draggable={false} className="aspect-square w-full rounded-md bg-white object-contain" />
                  {i === 0 && <span className="absolute left-1.5 top-1.5 rounded bg-a-accent px-1.5 py-0.5 text-[10px] font-semibold text-a-accent-fg">Primary</span>}
                </div>
              ) : (
                <button type="button" disabled={!canAdd} onClick={() => fileRef.current?.click()} className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-md border border-dashed border-a-border text-xs text-a-muted hover:bg-a-surface disabled:opacity-50">
                  <Icon name="upload" className="h-5 w-5" />Drop or click
                </button>
              )}
              {img && (
                <>
                  <input value={img.alt} disabled={readOnly} maxLength={300} onChange={(e) => setImages((a) => a.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} placeholder="Alt text" aria-label={`Alt text for ${slotLabel(i)}`} className={`${inputCls} !py-1 text-xs`} />
                  {!readOnly && (
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex gap-1">
                        <button type="button" onClick={() => reorder(i, i - 1)} disabled={i === 0} aria-label="Move earlier" className="rounded border border-a-border px-2 text-xs disabled:opacity-30">←</button>
                        <button type="button" onClick={() => reorder(i, i + 1)} disabled={i === images.length - 1} aria-label="Move later" className="rounded border border-a-border px-2 text-xs disabled:opacity-30">→</button>
                      </div>
                      <div className="flex gap-1">
                        <button type="button" onClick={() => { replaceRef.current.idx = i; fileRef.current?.click(); }} className="rounded border border-a-border px-2 text-xs hover:bg-a-surface">Replace</button>
                        <button type="button" onClick={() => setImages((a) => a.filter((_, j) => j !== i))} aria-label={`Remove ${slotLabel(i)}`} className="rounded border border-a-danger/40 p-1 text-a-danger"><Icon name="trash" className="h-3.5 w-3.5" /></button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ul>

      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileRef} type="file" hidden multiple accept="image/jpeg,image/png,image/webp,image/avif" onChange={(e) => { const files = [...(e.target.files ?? [])]; const r = replaceRef.current.idx; replaceRef.current.idx = null; e.target.value = ""; void upload(files, r); }} />
          <button type="button" disabled={busy || !canWriteMedia} title={!canWriteMedia ? "Your role can't upload media. Ask an admin for the media.write permission." : busy ? "Wait for the current upload to finish" : undefined} onClick={() => { replaceRef.current.idx = null; fileRef.current?.click(); }} className={button("secondary")}><Icon name="upload" className="h-4 w-4" />{busy ? <Busy>Uploading…</Busy> : "Upload from device"}</button>
          <button type="button" disabled={!canAdd} onClick={() => setPicker({ replace: null })} className={button("secondary")}><Icon name="image" className="h-4 w-4" />Select from library</button>
          <span className="text-xs text-a-muted">{images.length} {images.length === 1 ? "image" : "images"} · JPG, PNG, WEBP or AVIF, up to 10 MB each · drag tiles to reorder · the first image is the primary photo</span>
        </div>
      )}
      {!canWriteMedia && !readOnly && <p className="text-xs text-a-warn">Upload is disabled because your role lacks the media.write permission. You can still pick images already in the library.</p>}
      {note && <p role="status" className="text-xs text-a-warn">{note}</p>}
      {Object.values(uploads).map((u) => <p key={u.key} className={`text-xs ${u.status === "error" ? "text-a-danger" : "text-a-muted"}`} role={u.status === "error" ? "alert" : undefined}>{u.name}: {u.status === "error" ? u.error : u.status === "done" ? "uploaded" : u.status === "duplicate" ? "already in library, reused" : "uploading…"}</p>)}
      {error && <p role="alert" className="text-xs text-a-danger">{error}</p>}
      <p className="text-xs text-a-muted">All images should show this same product.</p>

      <MediaPicker open={!!picker} onClose={() => setPicker(null)} canWrite={canWriteMedia} multiple={picker?.replace == null}
        onSelect={(items) => setImages((cur) => place(cur, items.map((m) => toImg(m)), picker?.replace ?? null))} />
    </div>
  );
}

// ── Live preview ────────────────────────────────────────────────────────────
export function Preview({ f, image }: { f: ProductFormData; image?: string }) {
  const v = f.variants.find((x) => x.isActive) ?? f.variants[0];
  const tiers = [...(v?.priceTiers ?? [])].sort((a, b) => a.minQty - b.minQty);
  const base = v?.salePrice ?? 0;
  const moq = f.b2b.moq || 1;
  const best = tiers.length ? Math.min(base || Infinity, ...tiers.map((t) => t.price)) : base;
  const available = v ? Math.max(0, v.onHand - v.reserved) : 0;
  const status = !v ? "OUT_OF_STOCK" : v.tracked ? STOCK_STATUS(available, v.lowStockThreshold, v.allowBackorder) : v.availability;
  const canLabel = CAN_TYPES.find((c) => c.value === f.canType)?.label;
  return (
    <div className="space-y-3 text-sm" aria-label="Live product preview">
      <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg bg-white">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb(image, 480)} alt="" className="h-full w-full object-contain" />
        ) : <span className="text-xs text-a-muted">No image yet</span>}
      </div>
      <div>
        <p className="text-xs text-a-muted">{[canLabel, f.productCode && `Code ${f.productCode}`].filter(Boolean).join(" · ") || "Can type · product code"}</p>
        <p className="mt-0.5 text-base font-semibold text-a-fg">{f.name || "Product name"}</p>
        {f.shortDescription && <p className="mt-1 line-clamp-2 text-xs text-a-muted">{f.shortDescription}</p>}
      </div>
      {f.b2b.customQuoteRequired ? <p className="font-medium text-a-fg">Price on request</p> : (
        <p className="text-a-fg"><span className="text-lg font-semibold">{base > 0 ? formatUnits(best) : "$ —"}</span> <span className="text-xs text-a-muted">/ {UNIT_LABEL[f.b2b.unit].toLowerCase()}{tiers.length > 0 && best < base ? " (from)" : ""}</span></p>
      )}
      <p className="text-xs text-a-muted">MOQ: <b className="text-a-fg">{moq.toLocaleString("en-US")}</b> {UNIT_LABEL[f.b2b.unit].toLowerCase()}s{f.b2b.gstRate != null && ` · GST ${f.b2b.gstRate}% ${f.b2b.priceIncludesGst ? "incl." : "extra"}`}</p>
      {tiers.length > 0 && (
        <table className="w-full text-xs"><thead className="text-left text-a-muted"><tr><th className="py-1 font-medium">Quantity</th><th className="py-1 text-right font-medium">Price / unit</th></tr></thead>
          <tbody className="divide-y divide-a-border">{tiers.map((t, i) => <tr key={i}><td className="py-1">{t.minQty.toLocaleString("en-US")}{t.maxQty == null ? "+" : `–${t.maxQty.toLocaleString("en-US")}`}</td><td className="py-1 text-right">{formatUnits(t.price)}</td></tr>)}</tbody></table>
      )}
      <div className="flex flex-wrap gap-1.5">
        <Badge tone={status === "IN_STOCK" ? "ok" : status === "LOW_STOCK" ? "warn" : "danger"}>{status === "IN_STOCK" ? "In stock" : status === "LOW_STOCK" ? "Low stock" : "Out of stock"}</Badge>
        {f.b2b.sampleAvailable && <Badge>Sample available</Badge>}
        {(f.b2b.customization.printing || f.b2b.customization.logo) && <Badge>Custom printing</Badge>}
        {f.b2b.order.rfq && <Badge>RFQ</Badge>}
      </div>
    </div>
  );
}

export { Field, unitPriceForQty };
export type { VariantForm };
