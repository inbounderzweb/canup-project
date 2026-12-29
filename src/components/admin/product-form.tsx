"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { archiveProduct, saveProduct } from "@/app/actions/admin/products";
import { Card, Field, Icon, Notice, button, inputCls } from "./ui";
import { ProductVideoField } from "./product-video-field";
import { ChipInput, ImageManager, NumInput, Preview, Section, TierEditor, YesNo, type Img } from "./product-form-parts";
import { blankVariant, type ProductFormData, type SpecValue, type VariantForm } from "@/server/admin/product-form-types";
import {
  CAN_TYPES, GST_RATES, PACKAGING_LABEL, PACKAGING_TYPES, PRINT_LABEL, PRINT_METHODS, SPEC_DEFS, STOCK_STATUS, UNITS, UNIT_LABEL,
  tierProblems, visibleSpecs, type CanType, type SpecDef, type SpecKey, type Tier,
} from "@/server/catalogue/can-config";
import { Busy } from "@/components/loading/brand-loader";

const slugify = (s: string) => s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120);
/** Specs that can differ per variant (kept per variant; the rest live on the product). */
const VARIANT_SPECS: SpecKey[] = ["capacity", "heightMm", "diameterMm", "widthMm", "weightGrams", "finish"];
const SECTION_OF: [RegExp, string][] = [
  [/^(name|slug|productCode|canType|brandName|shortDescription|description|categoryIds)/, "basic"], [/^images/, "images"], [/^videoUrl/, "video"], [/^specs/, "specs"],
  [/^b2b\.packaging/, "packaging"], [/^b2b\.customization/, "custom"], [/^b2b\.order/, "vendor"], [/^seo/, "seo"], [/^(tags|applications)/, "org"],
  [/^variants\.\d+\.(onHand|lowStock|allowBackorder|tracked|availability)/, "inventory"], [/^(variants|b2b)/, "pricing"],
];
const sectionOf = (path: string) => SECTION_OF.find(([re]) => re.test(path))?.[1] ?? "basic";

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}
const LABELS: [RegExp, string][] = [
  [/^name$/, "Product name"], [/^slug$/, "URL slug"], [/^productCode$/, "Product code"], [/^canType$/, "Can type"], [/^description$/, "Full description"], [/^shortDescription$/, "Short description"],
  [/^images/, "Images"], [/^videoUrl$/, "Product video"], [/^b2b\.moq$/, "MOQ"], [/^b2b\.order\.maxQty$/, "Maximum purchase quantity"], [/^b2b\.order\.increment$/, "Quantity increment"],
  [/^b2b\.customization\.moq$/, "Customization MOQ"], [/^b2b\.packaging\.unitsPerBox$/, "Units per box"], [/^b2b\.packaging\.boxesPerCarton$/, "Boxes per carton"],
  [/^seo\.title$/, "SEO title"], [/^seo\.description$/, "Meta description"],
];
function labelOf(path: string) {
  const hit = LABELS.find(([re]) => re.test(path));
  if (hit) return hit[1];
  const m = path.match(/^variants\.(\d+)\.(\w+)(?:\.(\d+))?/);
  if (m) {
    const field = { sku: "SKU", label: "Name", salePrice: "Wholesale price", regularPrice: "MRP", priceTiers: "Pricing tier", onHand: "Available stock" }[m[2]] ?? m[2];
    return `Variant ${Number(m[1]) + 1} › ${field}${m[3] != null ? ` ${Number(m[3]) + 1}` : ""}`;
  }
  return path === "variants" ? "Variants" : path;
}

/** Spec field renderer (product-level or variant-level). Module-level so inputs keep focus between renders. */
function SpecInput({ def, value, onChange, idp, dis }: { def: SpecDef; value: SpecValue | undefined; onChange: (v: SpecValue | undefined) => void; idp: string; dis: boolean }) {
  if (def.kind === "enum") {
    return (
      <select id={idp} value={typeof value === "string" ? value : ""} disabled={dis} className={inputCls} onChange={(e) => onChange(e.target.value || undefined)}>
        <option value="">Not specified</option>{def.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  }
  if (def.kind === "capacity") {
    const c = typeof value === "object" ? value : undefined;
    return (
      <div className="flex gap-2">
        <NumInput id={idp} step="any" value={c?.value} disabled={dis} aria-label="Capacity value" onChange={(n) => onChange(n === undefined ? undefined : { value: n, unit: c?.unit ?? "ml" })} />
        <select aria-label="Capacity unit" value={c?.unit ?? "ml"} disabled={dis} className={`${inputCls} !w-24`} onChange={(e) => c && onChange({ ...c, unit: e.target.value as "ml" | "l" })}><option value="ml">ml</option><option value="l">litres</option></select>
      </div>
    );
  }
  return <div className="flex items-center gap-2"><NumInput id={idp} step="any" value={typeof value === "number" ? value : undefined} disabled={dis} onChange={onChange} /><span className="text-xs text-a-muted">{def.unit}</span></div>;
}

export function ProductForm({ initial, categories, readOnly = false, canWriteMedia, canDelete }: {
  initial: ProductFormData; categories: { id: string; name: string }[]; readOnly?: boolean; canWriteMedia: boolean; canDelete: boolean;
}) {
  const router = useRouter();
  const isNew = !initial.id;
  const [f, setF] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [images, setImages] = useState<Img[]>(initial.images.map((i) => ({ key: i.id, kind: "existing", refId: i.id, url: i.url, alt: i.alt })));
  const [msg, setMsg] = useState<{ tone: "ok" | "danger" | "neutral"; text: string } | null>(null);
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [added, setAdded] = useState<string[]>(() => {
    const b = initial.b2b, o = b.order, pk = b.packaging, c = b.customization;
    const on: string[] = [];
    if (pk.unitsPerBox || pk.boxesPerCarton || pk.cartonLengthMm || pk.cartonWidthMm || pk.cartonHeightMm || pk.cartonGrossWeightKg || pk.type || pk.leadTimeDays || pk.dispatchLocation || pk.deliveryAvailability || pk.customPackaging) on.push("packaging");
    if (c.printing || c.logo || c.colour || c.size || c.design || c.printMethod || c.moq || c.charges) on.push("custom");
    if (o.maxQty || o.increment > 1 || o.negotiation || o.rfq || o.expectedDelivery || !o.bulkEnabled || !o.enquiryEnabled) on.push("vendor");
    if (initial.tags.length || initial.applications.length) on.push("org");
    if (initial.seo.title || initial.seo.description || initial.seo.keywords.length) on.push("seo");
    return on;
  });
  const [extraSpecs, setExtraSpecs] = useState<SpecKey[]>([]);

  // What is stored right now (as the form would submit it). Used to skip no-op saves.
  const [baseline, setBaseline] = useState<string | null>(() => (isNew ? null : JSON.stringify(payload(initial.status))));
  const dis = readOnly || pending;
  const set = <K extends keyof ProductFormData>(k: K, v: ProductFormData[K]) => setF((p) => ({ ...p, [k]: v }));
  const setB2b = <K extends keyof ProductFormData["b2b"]>(k: K, v: ProductFormData["b2b"][K]) => setF((p) => ({ ...p, b2b: { ...p.b2b, [k]: v } }));
  const setPack = (patch: Partial<ProductFormData["b2b"]["packaging"]>) => setB2b("packaging", { ...f.b2b.packaging, ...patch });
  const setCust = (patch: Partial<ProductFormData["b2b"]["customization"]>) => setB2b("customization", { ...f.b2b.customization, ...patch });
  const setOrder = (patch: Partial<ProductFormData["b2b"]["order"]>) => setB2b("order", { ...f.b2b.order, ...patch });
  const setVariant = (i: number, patch: Partial<VariantForm>) => setF((p) => ({ ...p, variants: p.variants.map((v, j) => (j === i ? { ...v, ...patch } : v)) }));
  const setSpec = (key: SpecKey, v: SpecValue | undefined) => setF((p) => { const s = { ...p.specs }; if (v === undefined || v === "") delete s[key]; else s[key] = v; return { ...p, specs: s }; });
  const setAttr = (i: number, key: SpecKey, v: SpecValue | undefined) => setF((p) => ({ ...p, variants: p.variants.map((x, j) => { if (j !== i) return x; const a = { ...x.attributes }; if (v === undefined || v === "") delete a[key]; else a[key] = v; return { ...x, attributes: a }; }) }));

  const canType = f.canType as CanType | "";
  const shape = typeof f.specs.shape === "string" ? f.specs.shape : undefined;
  const shown = useMemo(() => {
    const base = visibleSpecs(canType, shape);
    const withValue = (Object.keys(f.specs) as SpecKey[]).filter((k) => !base.includes(k));
    return [...base, ...withValue, ...extraSpecs.filter((k) => !base.includes(k) && !withValue.includes(k))];
  }, [canType, shape, f.specs, extraSpecs]);
  const addable = (Object.keys(SPEC_DEFS) as SpecKey[]).filter((k) => !shown.includes(k));

  // ── client-side validation (mirrors the server; the server remains authoritative) ──
  const local = useMemo(() => {
    const e: Record<string, string> = {};
    if (f.name.trim().length < 2) e.name = "Enter a product name";
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.slug)) e.slug = "Lowercase letters, digits and hyphens";
    if (f.b2b.moq < 1) e["b2b.moq"] = "MOQ must be at least 1";
    if (f.b2b.order.maxQty != null && f.b2b.order.maxQty < f.b2b.moq) e["b2b.order.maxQty"] = "Below the minimum order quantity";
    if (f.b2b.order.increment < 1) e["b2b.order.increment"] = "Must be at least 1";
    const cm = f.b2b.customization.moq; if (cm != null && cm < 1) e["b2b.customization.moq"] = "Must be at least 1";
    const lo = f.b2b.packaging.unitsPerBox, hi = f.b2b.packaging.boxesPerCarton;
    if (lo != null && lo < 1) e["b2b.packaging.unitsPerBox"] = "Must be at least 1"; if (hi != null && hi < 1) e["b2b.packaging.boxesPerCarton"] = "Must be at least 1";
    const skus = new Set<string>();
    f.variants.forEach((v, i) => {
      if (v.sku.trim().length < 3) e[`variants.${i}.sku`] = "SKU needs 3+ characters";
      else if (skus.has(v.sku.toLowerCase())) e[`variants.${i}.sku`] = "Duplicate SKU"; else skus.add(v.sku.toLowerCase());
      if (!v.label.trim()) e[`variants.${i}.label`] = "Give this variant a name";
      if (v.isActive && v.salePrice <= 0 && !f.b2b.customQuoteRequired) e[`variants.${i}.salePrice`] = "Enter a wholesale price";
      if (v.regularPrice > 0 && v.salePrice > v.regularPrice) e[`variants.${i}.salePrice`] = "Wholesale price is above the MRP";
      tierProblems(v.priceTiers as Tier[], { moq: f.b2b.moq, basePrice: v.salePrice || undefined }).filter((p) => !/^First tier|^Tier price is above/.test(p.message)).forEach((p) => { e[`variants.${i}.priceTiers.${p.index}`] ??= p.message; });
      if (v.tracked && v.onHand < v.reserved) e[`variants.${i}.onHand`] = `${v.reserved} units are reserved; stock cannot go lower`;
    });
    return e;
  }, [f]);

  // Extra requirements that only apply when publishing (drafts can be incomplete).
  const publishGaps = useMemo(() => {
    const e: Record<string, string> = {};
    if (!f.canType && !(f.legacy && !isNew)) e.canType = "Choose a can type to publish";
    if (!f.variants.some((v) => v.isActive)) e.variants = "Publishing needs at least one active variant";
    return e;
  }, [f.canType, f.variants, f.legacy, isNew]);
  const err = (path: string) => fieldErr[path] ?? local[path];
  const [showLocal, setShowLocal] = useState(false);
  const [wantPublish, setWantPublish] = useState(false);
  const visibleErr = (path: string) => fieldErr[path] ?? (showLocal ? local[path] : undefined) ?? (wantPublish ? publishGaps[path] : undefined);
  const has = (id: string) => added.includes(id);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const k of Object.keys({ ...(showLocal ? local : {}), ...(wantPublish ? publishGaps : {}), ...fieldErr })) { const s = sectionOf(k); c[s] = (c[s] ?? 0) + 1; }
    return c;
  }, [local, fieldErr, showLocal, wantPublish, publishGaps]);
  const tierErrs = (i: number) => Object.fromEntries(Object.entries(visibleErrAll()).filter(([k]) => k.startsWith(`variants.${i}.priceTiers.`)).map(([k, m]) => [k.split(".")[3], m]));
  function visibleErrAll() { return { ...(showLocal ? local : {}), ...(wantPublish ? publishGaps : {}), ...fieldErr }; }

  const issues = useMemo(() => Object.entries({ ...(showLocal ? local : {}), ...(wantPublish ? publishGaps : {}), ...fieldErr }).map(([path, message]) => ({ path, label: labelOf(path), message })), [local, fieldErr, showLocal, wantPublish, publishGaps]);

  function payload(status: ProductFormData["status"]) {
    const useB2b = !(f.legacy && !f.canType);
    return {
      id: f.id, name: f.name, slug: f.slug, subtitle: f.subtitle, status, productCode: f.productCode, canType: f.canType, brandName: f.brandName,
      categoryIds: f.categoryIds, description: f.description, shortDescription: f.shortDescription, videoUrl: f.videoUrl, specs: f.specs, customFields: f.customFields.filter((c) => c.label.trim()), tags: f.tags, applications: f.applications, seo: f.seo,
      ...(useB2b ? { b2b: { ...f.b2b, packaging: f.b2b.packaging, customization: f.b2b.customization } } : {}),
      variants: f.variants.map((v) => ({ id: v.id, sku: v.sku, label: v.label, sizeValue: v.sizeValue, regularPrice: v.regularPrice, salePrice: v.salePrice, priceTiers: v.priceTiers, attributes: v.attributes, isActive: v.isActive, tracked: v.tracked, onHand: v.onHand, availability: v.availability, lowStockThreshold: v.lowStockThreshold, allowBackorder: v.allowBackorder })),
      images: images.map((i) => (i.kind === "media" ? { kind: "media" as const, mediaId: i.refId, alt: i.alt || undefined } : { kind: "existing" as const, id: i.refId, alt: i.alt || undefined })),
    };
  }

  function submit(status: ProductFormData["status"]) {
    if (readOnly) return;
    if (baseline !== null && baseline === JSON.stringify(payload(status))) {
      setFieldErr({}); setShowLocal(false); setWantPublish(false);
      setMsg({ tone: "neutral", text: "Nothing changed. There is nothing new to save." });
      return;
    }
    setMsg(null); setFieldErr({}); setShowLocal(true); setWantPublish(status === "ACTIVE");
    const blocking = { ...local, ...(status === "ACTIVE" ? publishGaps : {}) };
    const keys = Object.keys(blocking);
    if (keys.length) {
      setMsg({ tone: "danger", text: `Can't ${status === "ACTIVE" ? "publish" : "save"} yet: ${keys.length} ${keys.length === 1 ? "problem needs" : "problems need"} fixing (listed below).` });
      scrollToSection(sectionOf(keys[0]));
      return;
    }
    start(async () => {
      const sent = payload(status);
      const res = await saveProduct(sent);
      if (res.ok) {
        setBaseline(JSON.stringify(sent));
        setF((p) => ({ ...p, status }));
        setMsg({ tone: "ok", text: status === "ACTIVE" ? "Published. The storefront is updated." : "Saved as draft." });
        setShowLocal(false);
        if (isNew) router.replace(`/admin/products/${res.id}`); else router.refresh();
      } else {
        setMsg({ tone: "danger", text: res.error }); setFieldErr(res.fields ?? {}); const k = Object.keys(res.fields ?? {})[0]; if (k) scrollToSection(sectionOf(k)); else window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  }

  async function archive() {
    if (!f.id) return;
    start(async () => {
      const r = await archiveProduct(f.id!);
      if (r.ok) router.replace("/admin/products"); else { setConfirmArchive(false); setMsg({ tone: "danger", text: r.error ?? "Could not archive" }); }
    });
  }

  const av = f.variants.filter((v) => v.isActive);
  const checklist = [
    { label: "Product name", ok: f.name.trim().length >= 2, required: true },
    { label: "URL slug", ok: !local.slug, required: true },
    { label: "Can type", ok: !!f.canType || (f.legacy && !isNew), required: true },
    { label: "At least one active variant", ok: av.length > 0, required: true },
    { label: "SKU on every variant", ok: f.variants.every((v) => v.sku.trim().length >= 3), required: true },
    { label: "Wholesale price (or “custom quote required”)", ok: f.b2b.customQuoteRequired || av.every((v) => v.salePrice > 0), required: true },
    { label: "Minimum order quantity", ok: f.b2b.moq >= 1, required: true },
    { label: "Valid bulk pricing tiers", ok: !Object.keys(local).some((k) => k.includes("priceTiers")), required: true },
    { label: "At least one image", ok: images.length > 0, required: false },
    { label: "Product code", ok: !!f.productCode, required: false },
    { label: "Category", ok: f.categoryIds.length > 0, required: false },
    { label: "Short description", ok: !!f.shortDescription.trim(), required: false },
    { label: "Technical specifications", ok: Object.keys(f.specs).length > 0 || f.variants.some((v) => Object.keys(v.attributes).length > 0), required: false },
    { label: "GST rate", ok: f.b2b.gstRate != null, required: false },
    { label: "SEO title & description", ok: !!f.seo.title && !!f.seo.description, required: false },
  ];
  const cartonUnits = (f.b2b.packaging.unitsPerBox ?? 0) * (f.b2b.packaging.boxesPerCarton ?? 0);
  const variantSpecKeys = VARIANT_SPECS.filter((k) => shown.includes(k));
  const isLive = f.status === "ACTIVE";

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(isLive ? "ACTIVE" : "DRAFT"); }} className="space-y-5" noValidate>
      {msg && (
        <Notice tone={msg.tone}>
          <p className="font-medium">{msg.text}</p>
          {msg.tone === "danger" && issues.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {issues.map((i) => <li key={i.path}><button type="button" className="text-left underline underline-offset-2" onClick={() => scrollToSection(sectionOf(i.path))}><b>{i.label}</b>: {i.message}</button></li>)}
            </ul>
          )}
        </Notice>
      )}
      {f.reviewIssues.length > 0 && <Notice tone="warn">Needs review from the legacy import: {f.reviewIssues.join("; ")}</Notice>}
      {f.legacy && !isNew && <Notice tone="neutral">This product predates the can catalogue. Choose a can type to convert it to a wholesale product; until then its original details are left untouched.</Notice>}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {/* 1 ── Basic information */}
          <Section id="basic" title="Basic information" description="Name, code, type and descriptions" errors={counts.basic}>
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Product name" htmlFor="name" error={visibleErr("name")}>
                  <input id="name" value={f.name} disabled={dis} maxLength={200} className={inputCls} required
                    onChange={(e) => { const name = e.target.value; setF((p) => ({ ...p, name, slug: slugTouched ? p.slug : slugify(name) })); }} />
                </Field>
                <Field label="Product code" htmlFor="code" error={visibleErr("productCode")} hint="Unique internal code, e.g. CAN-330-AL">
                  <input id="code" value={f.productCode} disabled={dis} maxLength={40} className={inputCls} onChange={(e) => set("productCode", e.target.value.toUpperCase())} />
                </Field>
              </div>
              <Field label="URL slug" htmlFor="slug" error={visibleErr("slug")} hint={isNew ? "Generated from the name; you can edit it." : "Changing this changes the product's web address; old links will stop working."}>
                <div className="flex items-center gap-2"><span className="text-sm text-a-muted">/products/</span>
                  <input id="slug" value={f.slug} disabled={dis} className={inputCls} onChange={(e) => { setSlugTouched(true); set("slug", e.target.value.toLowerCase()); }} /></div>
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Can type" htmlFor="cantype" error={visibleErr("canType")} hint="Decides which specifications are shown below">
                  <select id="cantype" value={f.canType} disabled={dis} className={inputCls} onChange={(e) => set("canType", e.target.value as ProductFormData["canType"])}>
                    <option value="">Select a can type</option>{CAN_TYPES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </Field>
                <Field label="Brand (optional)" htmlFor="brand"><input id="brand" value={f.brandName} disabled={dis} maxLength={120} className={inputCls} onChange={(e) => set("brandName", e.target.value)} /></Field>
              </div>
              <fieldset disabled={dis}><legend className="mb-1.5 text-sm font-medium">Product category</legend>
                {categories.length === 0 ? <p className="text-xs text-a-muted">No categories yet.</p> : (
                  <div className="grid max-h-40 gap-1.5 overflow-y-auto sm:grid-cols-2">
                    {categories.map((c) => <label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.categoryIds.includes(c.id)} onChange={(e) => set("categoryIds", e.target.checked ? [...f.categoryIds, c.id] : f.categoryIds.filter((x) => x !== c.id))} />{c.name}</label>)}
                  </div>
                )}
                <p className="mt-1 text-xs text-a-muted">The first one ticked is the primary category.</p>
              </fieldset>
              <Field label="Short description" htmlFor="sdesc" hint={`${f.shortDescription.length}/500`}><textarea id="sdesc" rows={2} value={f.shortDescription} disabled={dis} maxLength={500} className={inputCls} onChange={(e) => set("shortDescription", e.target.value)} /></Field>
              <Field label="Full description" htmlFor="desc" error={visibleErr("description")}><textarea id="desc" rows={6} value={f.description} disabled={dis} maxLength={10000} className={inputCls} onChange={(e) => set("description", e.target.value)} /></Field>
            </div>
          </Section>

          {/* 2 ── Images */}
          <Section id="images" title="Product images" description="Add as many as you need; the first is the primary image" errors={counts.images}>
            <ImageManager images={images} setImages={(fn) => setImages(fn)} readOnly={readOnly} canWriteMedia={canWriteMedia} error={fieldErr.images} />
          </Section>

          {/* 2b ── Video */}
          <Section id="video" title="Product video" description="A YouTube video of the machine: shown on the product page with a QR code to watch it on a phone" errors={counts.video}>
            <ProductVideoField value={f.videoUrl} onChange={(v) => set("videoUrl", v)} disabled={dis} error={visibleErr("videoUrl")} productName={f.name} />
          </Section>

          {/* 3 ── Specifications */}
          <Section id="specs" defaultOpen={false} title="Technical specifications" description={canType ? `Fields for ${CAN_TYPES.find((c) => c.value === canType)?.label}. All optional.` : "Select a can type to see the relevant fields"} errors={counts.specs}>
            <div className="grid gap-4 sm:grid-cols-2">
              {shown.filter((k) => !VARIANT_SPECS.includes(k)).map((k) => (
                <Field key={k} label={`${SPEC_DEFS[k].label}${SPEC_DEFS[k].unit ? ` (${SPEC_DEFS[k].unit})` : ""}`} htmlFor={`spec-${k}`} hint={SPEC_DEFS[k].hint}>
                  <SpecInput dis={dis} def={SPEC_DEFS[k]} idp={`spec-${k}`} value={f.specs[k]} onChange={(v) => setSpec(k, v)} />
                </Field>
              ))}
            </div>
            <div className="mt-4 space-y-2 border-t border-a-border pt-3">
              <p className="text-sm font-medium">Custom fields</p>
              {f.customFields.length === 0 && <p className="text-xs text-a-muted">Need something not listed above (e.g. “Neck size”, “Seam type”)? Create your own field.</p>}
              {f.customFields.map((c, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                  <input aria-label={`Custom field ${i + 1} name`} placeholder="Field name" value={c.label} maxLength={60} disabled={dis} className={inputCls} onChange={(e) => set("customFields", f.customFields.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                  <input aria-label={`Custom field ${i + 1} value`} placeholder="Value" value={c.value} maxLength={300} disabled={dis} className={inputCls} onChange={(e) => set("customFields", f.customFields.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
                  {!readOnly && <button type="button" aria-label={`Remove custom field ${i + 1}`} onClick={() => set("customFields", f.customFields.filter((_, j) => j !== i))} className="rounded border border-a-danger/40 p-2 text-a-danger"><Icon name="trash" className="h-3.5 w-3.5" /></button>}
                </div>
              ))}
              {!readOnly && <button type="button" onClick={() => set("customFields", [...f.customFields, { label: "", value: "" }])} className={button("secondary")}><Icon name="plus" className="h-4 w-4" />Add custom field</button>}
            </div>
            {variantSpecKeys.length > 0 && <p className="mt-3 text-xs text-a-muted">Capacity, dimensions, weight and finish are set per variant under “Variants” so one product can offer several sizes.</p>}
            {!readOnly && addable.length > 0 && (
              <div className="mt-3 flex items-center gap-2">
                <select aria-label="Add another specification" value="" className={`${inputCls} !w-auto`} onChange={(e) => e.target.value && setExtraSpecs((s) => [...s, e.target.value as SpecKey])}>
                  <option value="">+ Add specification…</option>{addable.map((k) => <option key={k} value={k}>{SPEC_DEFS[k].label}</option>)}
                </select>
              </div>
            )}
          </Section>

          {/* Variants */}
          <Section id="variants" title="Variants" description="Capacity, dimensions and finish options, each with its own SKU, price tiers and stock" errors={counts.pricing}>
            {fieldErr.variants && <p role="alert" className="mb-2 text-xs text-a-danger">{fieldErr.variants}</p>}
            <div className="space-y-4">
              {f.variants.map((v, i) => (
                <fieldset key={v.id ?? `n${i}`} className="rounded-lg border border-a-border p-3" disabled={dis}>
                  <legend className="px-1 text-xs text-a-muted">{v.label || `Variant ${i + 1}`}</legend>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label="Variant name" error={visibleErr(`variants.${i}.label`)} htmlFor={`vl${i}`}><input id={`vl${i}`} value={v.label} className={inputCls} placeholder="330 ml · Matte" onChange={(e) => setVariant(i, { label: e.target.value })} /></Field>
                    <Field label="SKU" error={visibleErr(`variants.${i}.sku`)} htmlFor={`vs${i}`} hint="Unique across all products"><input id={`vs${i}`} value={v.sku} className={inputCls} placeholder="CAN-330-AL-MT" onChange={(e) => setVariant(i, { sku: e.target.value.toUpperCase() })} /></Field>
                    <div className="flex items-end"><label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={v.isActive} onChange={(e) => setVariant(i, { isActive: e.target.checked })} />Active (orderable)</label></div>
                  </div>
                  {variantSpecKeys.length > 0 && (
                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                      {variantSpecKeys.map((k) => (
                        <Field key={k} label={`${SPEC_DEFS[k].label}${SPEC_DEFS[k].unit ? ` (${SPEC_DEFS[k].unit})` : ""}`} htmlFor={`va-${i}-${k}`}>
                          <SpecInput dis={dis} def={SPEC_DEFS[k]} idp={`va-${i}-${k}`} value={v.attributes[k]} onChange={(x) => {
                            setAttr(i, k, x);
                            if (k === "capacity" && !v.label && typeof x === "object") setVariant(i, { label: `${x.value} ${x.unit === "l" ? "L" : "ml"}` });
                          }} />
                        </Field>
                      ))}
                    </div>
                  )}
                  {!readOnly && f.variants.length > 1 && !v.id && <button type="button" className={button("danger", "mt-3")} onClick={() => setF((p) => ({ ...p, variants: p.variants.filter((_, j) => j !== i) }))}>Remove variant</button>}
                </fieldset>
              ))}
            </div>
            {!readOnly && <button type="button" className={button("secondary", "mt-3")} onClick={() => setF((p) => ({ ...p, variants: [...p.variants, blankVariant()] }))}><Icon name="plus" className="h-4 w-4" />Add variant</button>}
            <p className="mt-3 text-xs text-a-muted">Saved variants can’t be deleted (past orders reference them); switch them off with “Active”.</p>
          </Section>

          {/* 4 ── Pricing & bulk */}
          <Section id="pricing" title="Pricing & bulk orders" description="Unit, MOQ, wholesale price, quantity tiers and GST" errors={counts.pricing}>
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Unit of measurement" htmlFor="unit"><select id="unit" value={f.b2b.unit} disabled={dis} className={inputCls} onChange={(e) => setB2b("unit", e.target.value as typeof f.b2b.unit)}>{UNITS.map((u) => <option key={u} value={u}>{UNIT_LABEL[u]}</option>)}</select></Field>
                <Field label="Minimum order quantity (MOQ)" htmlFor="moq" error={visibleErr("b2b.moq")}><NumInput id="moq" min={1} value={f.b2b.moq} disabled={dis} onChange={(v) => setB2b("moq", v ?? 0)} /></Field>
                <Field label="GST rate" htmlFor="gst"><select id="gst" value={f.b2b.gstRate ?? ""} disabled={dis} className={inputCls} onChange={(e) => setB2b("gstRate", e.target.value === "" ? undefined : Number(e.target.value))}><option value="">Not set</option>{GST_RATES.map((g) => <option key={g} value={g}>{g}%</option>)}</select></Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <YesNo label="Price includes GST" value={f.b2b.priceIncludesGst} disabled={dis} onChange={(v) => setB2b("priceIncludesGst", v)} />
                <YesNo label="Sample available" value={f.b2b.sampleAvailable} disabled={dis} onChange={(v) => setB2b("sampleAvailable", v)} />
                <YesNo label="Custom quote required" value={f.b2b.customQuoteRequired} disabled={dis} onChange={(v) => setB2b("customQuoteRequired", v)} hint="Hides the price; vendors request a quote" />
              </div>
              {f.variants.map((v, i) => (
                <div key={v.id ?? `p${i}`} className="space-y-3 rounded-lg border border-a-border p-3">
                  <p className="text-sm font-medium text-a-fg">{v.label || `Variant ${i + 1}`}</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label={`Standard wholesale price ($ / ${UNIT_LABEL[f.b2b.unit].toLowerCase()})`} error={visibleErr(`variants.${i}.salePrice`)} htmlFor={`sp${i}`}><NumInput id={`sp${i}`} step="0.01" value={v.salePrice || undefined} disabled={dis} onChange={(n) => setVariant(i, { salePrice: n ?? 0 })} /></Field>
                    <Field label="MRP ($, optional)" htmlFor={`mrp${i}`} hint="Leave blank if not applicable"><NumInput id={`mrp${i}`} step="0.01" value={v.regularPrice || undefined} disabled={dis} onChange={(n) => setVariant(i, { regularPrice: n ?? 0 })} /></Field>
                  </div>
                  <div><p className="mb-1.5 text-sm font-medium">Bulk pricing tiers</p>
                    <TierEditor tiers={v.priceTiers} basePrice={v.salePrice} moq={f.b2b.moq} disabled={dis} serverErrors={tierErrs(i)} onChange={(t) => setVariant(i, { priceTiers: t })} />
                  </div>
                </div>
              ))}
            </div>
          </Section>

          {/* 5 ── Packaging */}
          {(has("packaging") || counts.packaging > 0) && (
            <Section id="packaging" title="Packaging & supply" description="Box and carton configuration, lead time and dispatch" errors={counts.packaging}>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Units per box" htmlFor="upb" error={visibleErr("b2b.packaging.unitsPerBox")}><NumInput id="upb" min={1} value={f.b2b.packaging.unitsPerBox} disabled={dis} onChange={(v) => setPack({ unitsPerBox: v })} /></Field>
              <Field label="Boxes per carton" htmlFor="bpc" error={visibleErr("b2b.packaging.boxesPerCarton")}><NumInput id="bpc" min={1} value={f.b2b.packaging.boxesPerCarton} disabled={dis} onChange={(v) => setPack({ boxesPerCarton: v })} /></Field>
              <Field label="Total units per carton" htmlFor="upc" hint="Calculated"><input id="upc" readOnly value={cartonUnits ? cartonUnits.toLocaleString("en-US") : "—"} className={`${inputCls} bg-a-raised`} /></Field>
              <Field label="Carton length (mm)"><NumInput aria-label="Carton length in mm" value={f.b2b.packaging.cartonLengthMm} disabled={dis} onChange={(v) => setPack({ cartonLengthMm: v })} /></Field>
              <Field label="Carton width (mm)"><NumInput aria-label="Carton width in mm" value={f.b2b.packaging.cartonWidthMm} disabled={dis} onChange={(v) => setPack({ cartonWidthMm: v })} /></Field>
              <Field label="Carton height (mm)"><NumInput aria-label="Carton height in mm" value={f.b2b.packaging.cartonHeightMm} disabled={dis} onChange={(v) => setPack({ cartonHeightMm: v })} /></Field>
              <Field label="Gross weight per carton (kg)"><NumInput aria-label="Gross weight per carton in kg" step="0.01" value={f.b2b.packaging.cartonGrossWeightKg} disabled={dis} onChange={(v) => setPack({ cartonGrossWeightKg: v })} /></Field>
              <Field label="Packaging type" htmlFor="pkt"><select id="pkt" value={f.b2b.packaging.type} disabled={dis} className={inputCls} onChange={(e) => setPack({ type: e.target.value })}><option value="">Not specified</option>{PACKAGING_TYPES.map((p) => <option key={p} value={p}>{PACKAGING_LABEL[p]}</option>)}</select></Field>
              <Field label="Supply lead time (days)"><NumInput aria-label="Supply lead time in days" value={f.b2b.packaging.leadTimeDays} disabled={dis} onChange={(v) => setPack({ leadTimeDays: v })} /></Field>
              <Field label="Dispatch location" htmlFor="disp"><input id="disp" value={f.b2b.packaging.dispatchLocation} maxLength={120} disabled={dis} className={inputCls} onChange={(e) => setPack({ dispatchLocation: e.target.value })} /></Field>
              <Field label="Delivery availability" htmlFor="deliv" hint="e.g. Pan-India, South India only"><input id="deliv" value={f.b2b.packaging.deliveryAvailability} maxLength={200} disabled={dis} className={inputCls} onChange={(e) => setPack({ deliveryAvailability: e.target.value })} /></Field>
              <div className="flex items-end"><YesNo label="Custom packaging available" value={f.b2b.packaging.customPackaging} disabled={dis} onChange={(v) => setPack({ customPackaging: v })} /></div>
            </div>
          </Section>
          )}

          {/* 6 ── Customization */}
          {(has("custom") || counts.custom > 0) && (
            <Section id="custom" title="Customization options" description="Printing, branding and made-to-order options" errors={counts.custom}>
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <YesNo label="Custom printing" value={f.b2b.customization.printing} disabled={dis} onChange={(v) => setCust({ printing: v })} />
                <YesNo label="Logo printing" value={f.b2b.customization.logo} disabled={dis} onChange={(v) => setCust({ logo: v })} />
                <YesNo label="Custom colour" value={f.b2b.customization.colour} disabled={dis} onChange={(v) => setCust({ colour: v })} />
                <YesNo label="Custom size" value={f.b2b.customization.size} disabled={dis} onChange={(v) => setCust({ size: v })} />
                <YesNo label="Custom design" value={f.b2b.customization.design} disabled={dis} onChange={(v) => setCust({ design: v })} />
              </div>
              {(f.b2b.customization.printing || f.b2b.customization.logo || f.b2b.customization.colour || f.b2b.customization.size || f.b2b.customization.design) && (
                <div className="grid gap-4 sm:grid-cols-3">
                  {(f.b2b.customization.printing || f.b2b.customization.logo || f.b2b.customization.design) && (
                    <Field label="Printing method" htmlFor="pm"><select id="pm" value={f.b2b.customization.printMethod} disabled={dis} className={inputCls} onChange={(e) => setCust({ printMethod: e.target.value })}><option value="">Not specified</option>{PRINT_METHODS.map((p) => <option key={p} value={p}>{PRINT_LABEL[p]}</option>)}</select></Field>
                  )}
                  <Field label="Customization MOQ" htmlFor="cmoq" error={visibleErr("b2b.customization.moq")}><NumInput id="cmoq" min={1} value={f.b2b.customization.moq} disabled={dis} onChange={(v) => setCust({ moq: v })} /></Field>
                  <Field label="Customization charges ($, optional)" htmlFor="cch"><NumInput id="cch" step="0.01" value={f.b2b.customization.charges} disabled={dis} onChange={(v) => setCust({ charges: v })} /></Field>
                </div>
              )}
            </div>
          </Section>
          )}

          {/* 7 ── Inventory */}
          <Section id="inventory" title="Inventory & stock" description="Per variant. Orders can’t exceed available stock unless backorders are allowed." defaultOpen={false} errors={counts.inventory}>
            <div className="space-y-3">
              {f.variants.map((v, i) => {
                const available = Math.max(0, v.onHand - v.reserved);
                const st = v.tracked ? STOCK_STATUS(available, v.lowStockThreshold, v.allowBackorder) : v.availability;
                return (
                  <fieldset key={v.id ?? `i${i}`} className="rounded-lg border border-a-border p-3" disabled={dis}>
                    <legend className="px-1 text-xs text-a-muted">{v.label || `Variant ${i + 1}`} · {v.sku || "no SKU"}</legend>
                    <div className="flex flex-wrap items-end gap-4">
                      <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" role="switch" checked={v.tracked} onChange={(e) => setVariant(i, { tracked: e.target.checked })} />Track inventory</label>
                      {v.tracked ? (
                        <>
                          <Field label="Available stock" error={visibleErr(`variants.${i}.onHand`)} htmlFor={`oh${i}`}><NumInput id={`oh${i}`} min={v.reserved} value={v.onHand} className="!w-32" onChange={(n) => setVariant(i, { onHand: Math.max(0, Math.floor(n ?? 0)) })} /></Field>
                          <Field label="Reserved" hint="By open orders"><input readOnly value={v.reserved.toLocaleString("en-US")} aria-label="Reserved stock" className={`${inputCls} !w-28 bg-a-raised`} /></Field>
                          <Field label="Low stock alert at" htmlFor={`ls${i}`}><NumInput id={`ls${i}`} value={v.lowStockThreshold} className="!w-28" onChange={(n) => setVariant(i, { lowStockThreshold: Math.max(0, Math.floor(n ?? 0)) })} /></Field>
                        </>
                      ) : (
                        <Field label="Availability" htmlFor={`av${i}`}><select id={`av${i}`} value={v.availability} className={`${inputCls} !w-auto`} onChange={(e) => setVariant(i, { availability: e.target.value as VariantForm["availability"] })}><option value="IN_STOCK">In stock</option><option value="OUT_OF_STOCK">Out of stock</option></select></Field>
                      )}
                      <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={v.allowBackorder} onChange={(e) => setVariant(i, { allowBackorder: e.target.checked })} />Allow backorders</label>
                      <span className={`pb-2 text-sm font-medium ${st === "IN_STOCK" ? "text-a-ok" : st === "LOW_STOCK" ? "text-a-warn" : "text-a-danger"}`}>{st === "IN_STOCK" ? "In stock" : st === "LOW_STOCK" ? "Low stock" : "Out of stock"}{v.tracked && ` · ${available.toLocaleString("en-US")} available`}</span>
                    </div>
                  </fieldset>
                );
              })}
            </div>
          </Section>

          {/* 8 ── Vendor order settings */}
          {(has("vendor") || counts.vendor > 0) && (
            <Section id="vendor" title="Vendor order settings" description="Purchase limits, negotiation and quotation" errors={counts.vendor}>
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <YesNo label="Enable bulk ordering" value={f.b2b.order.bulkEnabled} disabled={dis} onChange={(v) => setOrder({ bulkEnabled: v })} />
                <YesNo label="Vendor enquiries" value={f.b2b.order.enquiryEnabled} disabled={dis} onChange={(v) => setOrder({ enquiryEnabled: v })} hint="Show “Enquire” on the product page" />
                <YesNo label="Enable price negotiation" value={f.b2b.order.negotiation} disabled={dis} onChange={(v) => setOrder({ negotiation: v })} />
                <YesNo label="Enable Request for Quote (RFQ)" value={f.b2b.order.rfq} disabled={dis} onChange={(v) => setOrder({ rfq: v })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Minimum purchase quantity" hint="Uses the MOQ above"><input readOnly aria-label="Minimum purchase quantity" value={f.b2b.moq.toLocaleString("en-US")} className={`${inputCls} bg-a-raised`} /></Field>
                <Field label="Maximum purchase quantity (optional)" htmlFor="maxq" error={visibleErr("b2b.order.maxQty")}><NumInput id="maxq" min={1} value={f.b2b.order.maxQty} disabled={dis} onChange={(v) => setOrder({ maxQty: v })} /></Field>
                <Field label="Quantity increment" htmlFor="inc" error={visibleErr("b2b.order.increment")} hint="e.g. 100 = multiples of 100 above the MOQ"><NumInput id="inc" min={1} value={f.b2b.order.increment} disabled={dis} onChange={(v) => setOrder({ increment: v ?? 1 })} /></Field>
              </div>
              <Field label="Expected delivery time" htmlFor="edt" hint="Shown to vendors, e.g. 7–10 working days"><input id="edt" value={f.b2b.order.expectedDelivery} maxLength={120} disabled={dis} className={inputCls} onChange={(e) => setOrder({ expectedDelivery: e.target.value })} /></Field>
            </div>
          </Section>
          )}

          {/* 10 ── Organisation */}
          {(has("org") || counts.org > 0) && (
            <Section id="org" title="Organisation" description="Tags and the industries this can serves" errors={counts.org}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Product tags" htmlFor="tags"><ChipInput id="tags" value={f.tags} disabled={dis} onChange={(v) => set("tags", v)} placeholder="e.g. 330ml, slim, export" /></Field>
              <Field label="Application / industry" htmlFor="apps" hint="Beverage, food, paints, cosmetics…"><ChipInput id="apps" value={f.applications} disabled={dis} onChange={(v) => set("applications", v)} /></Field>
            </div>
            <p className="mt-3 text-xs text-a-muted">Can material is set under Technical specifications; the status is under Visibility.</p>
          </Section>
          )}

          {/* 11 ── SEO */}
          {(has("seo") || counts.seo > 0) && (
            <Section id="seo" title="SEO settings" description="Search engine listing" errors={counts.seo}>
            <div className="space-y-4">
              <Field label="SEO page title" htmlFor="seot" error={visibleErr("seo.title")} hint={`${f.seo.title.length}/70`}><input id="seot" value={f.seo.title} disabled={dis} maxLength={70} className={inputCls} onChange={(e) => set("seo", { ...f.seo, title: e.target.value })} /></Field>
              <Field label="Meta description" htmlFor="seod" error={visibleErr("seo.description")} hint={`${f.seo.description.length}/200`}><textarea id="seod" rows={3} value={f.seo.description} disabled={dis} maxLength={200} className={inputCls} onChange={(e) => set("seo", { ...f.seo, description: e.target.value })} /></Field>
              <Field label="SEO keywords" htmlFor="seok"><ChipInput id="seok" value={f.seo.keywords} disabled={dis} onChange={(v) => set("seo", { ...f.seo, keywords: v })} /></Field>
              <p className="text-xs text-a-muted">Product URL: /products/{f.slug || "…"} (edit under Basic information).</p>
            </div>
          </Section>
          )}

          {!readOnly && (
            <div className="rounded-xl border border-dashed border-a-border p-3">
              <p className="mb-2 text-xs text-a-muted">Optional details. Add only what this product needs.</p>
              <div className="flex flex-wrap gap-2">
                {([["packaging", "Packaging & supply"], ["custom", "Customization"], ["vendor", "Vendor order settings"], ["org", "Tags & industry"], ["seo", "SEO"]] as const).map(([id, label]) => has(id)
                  ? <button key={id} type="button" onClick={() => setAdded((a) => a.filter((x) => x !== id))} disabled={(counts[id] ?? 0) > 0} className="rounded-full border border-a-accent bg-a-accent/10 px-3 py-1 text-xs text-a-fg disabled:opacity-60" title="Hide this section (values are kept)">✓ {label} ×</button>
                  : <button key={id} type="button" onClick={() => { setAdded((a) => [...a, id]); setTimeout(() => scrollToSection(id), 50); }} className="rounded-full border border-a-border px-3 py-1 text-xs hover:bg-a-raised">+ {label}</button>)}
              </div>
            </div>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          <Card title="Live preview"><Preview f={f} image={images[0]?.url} /></Card>
          <Card title="Publish checklist">
            <ul className="space-y-1.5 text-sm">
              {checklist.map((c) => (
                <li key={c.label} className="flex items-start gap-2">
                  <span aria-hidden className={c.ok ? "text-a-ok" : c.required ? "text-a-danger" : "text-a-warn"}>{c.ok ? "✓" : c.required ? "✗" : "!"}</span>
                  <span className={c.ok ? "text-a-muted" : "text-a-fg"}><span className="sr-only">{c.ok ? "Done: " : c.required ? "Missing: " : "Recommended: "}</span>{c.label}{!c.ok && !c.required && <span className="text-xs text-a-muted"> (recommended)</span>}</span>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="Visibility">
            <Field label="Status" htmlFor="status" hint={f.status === "ACTIVE" ? "Visible to vendors on the storefront" : "Hidden from the storefront"}>
              <select id="status" value={f.status} disabled={dis} className={inputCls} onChange={(e) => set("status", e.target.value as ProductFormData["status"])}>
                <option value="DRAFT">Draft</option><option value="ACTIVE">Published</option><option value="ARCHIVED">Archived</option>
              </select>
            </Field>
          </Card>
          {canDelete && f.id && (
            <Card title="Danger zone">
              {!confirmArchive ? <button type="button" className={button("danger")} onClick={() => setConfirmArchive(true)}>Archive product</button>
                : <div className="space-y-2"><p className="text-sm">Hide this product from the store?</p><div className="flex gap-2"><button type="button" onClick={archive} disabled={pending} className={button("danger")}>Yes, archive</button><button type="button" onClick={() => setConfirmArchive(false)} className={button("secondary")}>Cancel</button></div></div>}
            </Card>
          )}
        </aside>
      </div>

      {!readOnly && (() => {
        const draftSame = baseline !== null && baseline === JSON.stringify(payload("DRAFT"));
        const liveSame = baseline !== null && baseline === JSON.stringify(payload("ACTIVE"));
        const unchanged = isLive ? liveSame : draftSame; // what the form would save right now
        const draftReason = draftSame ? "Already saved as a draft with these values. Edit something to enable." : undefined;
        const liveReason = liveSame ? "Already published with these values. Edit something to enable." : undefined;
        return (
          <div className="sticky bottom-0 z-20 -mx-4 border-t border-a-border bg-a-surface/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
            <div className="flex flex-wrap items-center justify-end gap-3">
              <span role="status" className={`mr-auto text-xs ${pending ? "text-a-muted" : unchanged ? "text-a-muted" : "text-a-warn"}`}>
                {pending ? <Busy>Saving…</Busy> : isNew ? "New product: not saved yet" : unchanged ? "✓ All changes saved. Edit something to enable saving." : "● You have unsaved changes"}
              </span>
              <button type="button" onClick={() => router.push("/admin/products")} className={button("secondary")}>Back</button>
              <button type="button" disabled={pending || draftSame} title={draftReason} aria-label={draftReason ? `Save as draft (disabled: ${draftReason})` : undefined} onClick={() => submit("DRAFT")} className={button("secondary", "min-w-32")}>{pending ? <Busy>Saving…</Busy> : draftSame ? "Saved as draft" : "Save as draft"}</button>
              <button type="button" disabled={pending || liveSame} title={liveReason} aria-label={liveReason ? `Publish (disabled: ${liveReason})` : undefined} onClick={() => submit("ACTIVE")} className={button("primary", "min-w-36")}>{pending ? <Busy>Saving…</Busy> : liveSame ? "Published" : isLive ? "Update & publish" : "Publish product"}</button>
            </div>
          </div>
        );
      })()}
    </form>
  );
}
