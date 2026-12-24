"use client";

import Image from "@/components/store/store-image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ImageDTO, ProductDetailDTO } from "@/lib/catalogue-types";
import { discountPercent } from "@/lib/catalogue-types";
import { useCart } from "./cart-context";
import { WishlistButton } from "./wishlist-button";
import { CheckIcon, ChevronLeft, ChevronRight, CloseIcon, ShieldIcon, TruckIcon } from "./icons";
import { FREE_DELIVERY_ABOVE, categoryLabel } from "./site-config";
import { ProductStage } from "./product-stage";
import { formatMoney } from "@/lib/currency";

// Fixed copy shown on every product page (the store's own marketing/spec text).
const FEATURES = ["Wholesale pricing", "Quantity-based discounts", "Custom options available", "Reliable bulk supply"];
const ABOUT = [
  "Consistent quality, made for bulk and production use",
  "Suitable for retail, food, beverage and industrial packaging",
  "Securely packed for safe transport",
  "Recyclable materials",
  "Available in multiple sizes and finishes",
];

export function ProductView({ product: p, initialVariantId }: { product: ProductDetailDTO; initialVariantId: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const { add, setOpen } = useCart();
  const [variantId, setVariantId] = useState(initialVariantId);
  const [qty, setQty] = useState(1);
  const [index, setIndex] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  // Phones: once the buy buttons scroll out of view (upwards), a slim bar with price + Add to cart slides up.
  const buyRef = useRef<HTMLDivElement>(null);
  const [showBar, setShowBar] = useState(false);
  useEffect(() => {
    const el = buyRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setShowBar(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const variant = p.variants.find((v) => v.id === variantId) ?? null;
  // Selected size's own photo first, then the product gallery (deduplicated by URL).
  const images = useMemo(() => {
    const list: ImageDTO[] = [...(variant?.image ? [variant.image] : []), ...p.images];
    return list.filter((img, i) => list.findIndex((x) => x.url === img.url) === i);
  }, [variant, p.images]);
  const current = images[Math.min(index, images.length - 1)];

  const outOfStock = !variant || !variant.inStock;
  const off = variant ? discountPercent(variant.regularPrice, variant.salePrice) : 0;
  const unitSale = variant ? variant.salePrice : 0; // cents
  const unitRegular = variant ? variant.regularPrice : 0;
  const save = unitRegular - unitSale;

  const selectVariant = (id: string) => {
    setVariantId(id);
    setIndex(0);
    setQty(1);
    router.replace(`${pathname}?variant=${id}`, { scroll: false });
  };
  const step = (d: number) => setIndex((i) => (i + d + images.length) % images.length);
  const addToCart = () => { if (variant && !outOfStock) add(variant.id, qty, p.name); };

  const specs: [string, string][] = [
    ["Brand", "Canup"],
    ["Category", p.categoryName ? categoryLabel(p.categoryName) : "—"],
    ...(variant ? [["Size / Volume", variant.label] as [string, string]] : []),
    ["Country of Origin", "India"],
  ];
  const hasNotes = p.notes.top.length > 0 || p.notes.middle.length > 0 || p.notes.base.length > 0;

  return (
    <>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:gap-14">
        {/* Gallery */}
        <div className="flex min-w-0 flex-col gap-4 md:sticky md:top-28 md:self-start">
          <ProductStage className="group aspect-square w-full rounded-[10px] border border-line" mark="h-[64%]!">
            {current ? (
              <button type="button" onClick={() => setFullscreen(true)} className="relative h-full w-full cursor-zoom-in" aria-label="Open image in full screen">
                <Image key={current.url} src={current.url} alt={p.name} fill loading="eager" fetchPriority="high" sizes="(min-width:1440px) 690px, (min-width:768px) 48vw, 100vw"
                  className="image-slide-in object-contain px-[12%] pt-[7%] pb-[11%] drop-shadow-[0_14px_24px_rgb(0_0_0/0.2)] transition-transform duration-500 ease-out md:group-hover:scale-[1.04]" />
              </button>
            ) : (
              <div className="grid h-full w-full place-items-center text-sm text-muted">No image available</div>
            )}
            {off > 0 && <span className="pointer-events-none absolute top-4 left-4 rounded-full bg-accent px-3 py-1.5 text-[13px] leading-none font-medium text-snow">Save {off}%</span>}
            {images.length > 1 && (
              <>
                <button type="button" onClick={() => step(-1)} aria-label="Previous image" className="absolute top-1/2 left-3 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow-md transition-colors hover:bg-accent md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100">
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button type="button" onClick={() => step(1)} aria-label="Next image" className="absolute top-1/2 right-3 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow-md transition-colors hover:bg-accent md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100">
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}
          </ProductStage>
          {images.length > 1 && (
            <div className="no-scrollbar flex snap-x gap-3 overflow-x-auto">
              {images.map((img, i) => (
                <button key={img.url} type="button" onClick={() => setIndex(i)} aria-label={`Show image ${i + 1}`} aria-current={i === index}
                  className={`product-stage h-20 w-20 shrink-0 snap-start overflow-hidden rounded-md border-2 transition-colors md:h-24 md:w-24 ${i === index ? "border-navy" : "border-transparent hover:border-line-strong"}`}>
                  <Image src={img.url} alt="" fill sizes="96px" className="object-contain p-1.5" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="rise-in flex min-w-0 flex-col">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              {p.categoryName && <p className="text-[13px] tracking-wider text-muted uppercase">{categoryLabel(p.categoryName)}</p>}
              <h1 className="mt-1 font-heading text-[32px] leading-[1.05] font-bold text-heading md:text-[40px]">{p.name}</h1>
              {p.inspiredByName && <p className="mt-1.5 text-[15px] text-body">Inspired by {p.inspiredByName}</p>}
            </div>
            <WishlistButton productId={p.id} variantId={variant?.id ?? null} />
          </div>

          {variant && (
            <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-[30px] leading-none font-bold text-ink md:text-[34px]">{formatMoney(unitSale * qty)}</span>
              {off > 0 && <span className="text-[18px] text-muted line-through">{formatMoney(unitRegular * qty)}</span>}
              {off > 0 && <span className="bg-accent px-2 py-1 text-[12px] leading-none font-bold text-snow">-{off}%</span>}
            </div>
          )}
          <p className="mt-2 text-[13px] text-muted">
            Inclusive of all taxes.{save > 0 ? <span className="font-semibold text-sale"> You save {formatMoney(save * qty)}.</span> : null}
          </p>

          <ul className="mt-6 grid grid-cols-1 gap-2.5 border-y border-line py-5 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <li key={f} className="flex items-center gap-2.5 text-[15px] text-body">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent text-snow"><CheckIcon className="h-3 w-3" strokeWidth={3} /></span>{f}
              </li>
            ))}
          </ul>

          <fieldset className="mt-6">
            <legend className="mb-3 text-[15px] font-semibold text-ink">Size: <span className="font-normal text-body">{variant?.label ?? "Select"}</span></legend>
            <div className="no-scrollbar -mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:gap-3 sm:overflow-visible sm:px-0" role="radiogroup" aria-label="Size">
              {p.variants.map((v) => {
                const vOff = discountPercent(v.regularPrice, v.salePrice);
                const selected = v.id === variantId;
                return (
                  <button key={v.id} type="button" role="radio" aria-checked={selected} onClick={() => selectVariant(v.id)}
                    className={`relative shrink-0 snap-start whitespace-nowrap rounded-full border px-4 py-2 text-left text-[14px] transition-colors sm:px-5 sm:py-2.5 sm:text-[15px] ${selected ? "border-navy bg-navy text-white" : "border-line bg-white text-ink hover:border-navy"} ${v.inStock ? "" : "text-muted line-through opacity-70"}`}>
                    <span className="font-semibold">{v.label}</span>
                    <span className={`ml-2 text-[13px] ${selected ? "text-white/75" : "text-muted"}`}>{formatMoney(v.salePrice)}{vOff > 0 ? ` · ${vOff}% off` : ""}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <p className={`mt-4 text-[14px] font-semibold sm:mt-5 ${outOfStock ? "text-sale" : "text-[#2e7d32]"}`} role="status">
            {outOfStock ? "Out of stock" : "In stock"}
          </p>

          <div ref={buyRef} className="mt-3 sm:mt-4">
            <p className="mb-2 hidden text-[15px] font-semibold text-ink sm:block">Quantity</p>
            <div className="flex gap-2 sm:gap-3">
              <div className="flex h-11 w-[112px] shrink-0 items-center justify-between rounded-full border border-line sm:h-12 sm:w-[132px]" role="group" aria-label="Quantity">
                <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="grid h-full w-10 place-items-center text-xl text-body hover:text-ink sm:w-11" aria-label="Decrease quantity">−</button>
                <span className="min-w-8 text-center text-[16px] font-semibold" aria-live="polite">{qty}</span>
                <button type="button" onClick={() => setQty((q) => Math.min(99, q + 1))} className="grid h-full w-10 place-items-center text-xl text-body hover:text-ink sm:w-11" aria-label="Increase quantity">+</button>
              </div>
              <button type="button" disabled={outOfStock} onClick={addToCart} className="btn btn-outline flex-1 max-sm:min-h-11! max-sm:px-4! max-sm:text-[14px]!">
                {outOfStock ? "Out of stock" : "Add to cart"}
              </button>
            </div>
            <button type="button" disabled={outOfStock} onClick={() => { addToCart(); setOpen(true); }} className="btn btn-accent mt-2.5 w-full max-sm:min-h-11! max-sm:text-[14px]! sm:mt-3">
              Buy it now
            </button>
          </div>

          <ul className="mt-6 grid gap-3 bg-surface p-5 text-[14px] text-body sm:grid-cols-2">
            <li className="flex items-center gap-3"><TruckIcon className="h-6 w-6 shrink-0 text-navy" />Free delivery on orders over {FREE_DELIVERY_ABOVE}</li>
            <li className="flex items-center gap-3"><ShieldIcon className="h-6 w-6 shrink-0 text-navy" />Secure checkout</li>
          </ul>

          <div className="mt-8 divide-y divide-line border-y border-line">
            {p.description && (
              <Section title="Description" open>
                <p className="text-[15px] leading-7 whitespace-pre-line text-body">{p.description}</p>
              </Section>
            )}
            {hasNotes && (
              <Section title="Product notes" open={!p.description}>
                <dl className="grid grid-cols-[6rem_1fr] gap-y-2 text-[15px] text-body">
                  {(["top", "middle", "base"] as const).filter((k) => p.notes[k].length).map((k) => (
                    <div key={k} className="contents"><dt className="font-semibold text-ink capitalize">{k}</dt><dd>{p.notes[k].join(", ")}</dd></div>
                  ))}
                </dl>
              </Section>
            )}
            <Section title="About this product">
              <ul className="space-y-2">
                {ABOUT.map((a) => <li key={a} className="flex gap-2.5 text-[15px] text-body"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />{a}</li>)}
              </ul>
            </Section>
            <Section title="Specifications">
              <dl className="text-[14px]">
                {specs.map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[9rem_1fr] gap-4 border-b border-line py-2.5 last:border-0">
                    <dt className="font-semibold text-ink">{k}</dt><dd className="text-body">{v}</dd>
                  </div>
                ))}
              </dl>
            </Section>
          </div>
        </div>
      </div>

      {/* Phones: sticky buy bar once the main buttons are scrolled past */}
      <div aria-hidden={!showBar} inert={!showBar}
        className={`buy-bar fixed inset-x-0 bottom-0 z-[45] border-t border-line bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgb(0_0_0/0.08)] backdrop-blur transition-transform duration-300 ease-out lg:hidden ${showBar ? "translate-y-0" : "translate-y-full"}`}
        data-show={showBar || undefined}>
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] text-muted">{p.name}{variant?.label ? ` · ${variant.label}` : ""}</p>
            <p className="font-heading text-[18px] leading-tight font-bold text-ink">{formatMoney(unitSale * qty)}{qty > 1 && <span className="ml-1 text-[12px] font-normal text-muted">({qty} × {formatMoney(unitSale)})</span>}</p>
          </div>
          <button type="button" disabled={outOfStock} onClick={addToCart} className="btn btn-accent min-h-11! shrink-0 px-5! text-[14px]!">
            {outOfStock ? "Out of stock" : "Add to cart"}
          </button>
        </div>
      </div>

      {fullscreen && current && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/90 p-4" onClick={() => setFullscreen(false)} role="dialog" aria-modal="true" aria-label={`${p.name} image`}>
          <button type="button" className="absolute top-4 right-4 grid h-11 w-11 place-items-center rounded-full bg-snow/10 text-snow" onClick={() => setFullscreen(false)} aria-label="Close image">
            <CloseIcon className="h-6 w-6" />
          </button>
          <Image src={current.url} alt={p.name} width={current.width} height={current.height} sizes="92vw" onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[92vw] object-contain" />
        </div>
      )}
    </>
  );
}

/** Native disclosure: no JS state, keyboard accessible, works before hydration. */
function Section({ title, open = false, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group py-1">
      <summary className="flex cursor-pointer list-none items-center justify-between py-4 font-heading text-[20px] font-bold text-heading [&::-webkit-details-marker]:hidden">
        {title}
        <span className="text-2xl leading-none font-normal text-muted transition-transform group-open:rotate-45" aria-hidden="true">+</span>
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  );
}
