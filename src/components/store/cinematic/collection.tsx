import Link from "next/link";
import Image from "@/components/store/store-image";
import { categoryLabel } from "@/components/store/site-config";
import type { HomeProductDTO } from "@/lib/catalogue-types";
import { CollectionMotion, QuoteLink } from "./collection-client";
import { formatMoney } from "@/lib/currency";
import { StageMark } from "@/components/store/product-stage";

function Price({ p }: { p: HomeProductDTO }) {
  const v = p.variant;
  if (p.quoteOnly || !v || v.salePrice <= 0) return <span className="text-gold-soft">Price on quotation</span>;
  return (
    <span>
      <span className="font-semibold text-white">{formatMoney(v.salePrice)}</span>
      <span className="text-silver-dim"> / {(p.unitLabel ?? "piece").toLowerCase()}</span>
    </span>
  );
}

/** "Explore our product collection": products managed in the admin, styled for the dark homepage. */
export function Collection({ products }: { products: HomeProductDTO[] }) {
  return (
    <section id="products" aria-labelledby="collection-title" className="relative bg-coal-900 py-20 md:py-28">
      <CollectionMotion>
        <div className="container-page">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p data-fx="eyebrow" className="cine-eyebrow">05 — The collection</p>
              <h2 id="collection-title" data-fx="scatter" className="cine-display mt-4 max-w-[13ch] text-[clamp(2rem,4.6vw,4.5rem)] text-white">
                Explore our <span className="text-gold-soft">product collection.</span>
              </h2>
            </div>
            <Link href="/shop" className="cine-btn cine-btn-ghost">View all products</Link>
          </div>

          {products.length === 0 ? (
            <div className="mt-14 border border-white/10 p-10 text-center">
              <p className="text-[16px] text-silver">The catalogue is being updated. Tell us what you need and we’ll send options and prices.</p>
              <a href="#bulk-order" className="cine-btn cine-btn-gold mt-6">Request a quote</a>
            </div>
          ) : (
            <ul className="mt-14 grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {products.map((p, i) => {
                const href = `/products/${p.slug}${p.variant ? `?variant=${p.variant.id}` : ""}`;
                const category = p.canTypeLabel ?? (p.categoryName ? categoryLabel(p.categoryName) : null);
                // Phones only: every second card flips to text-first with a slightly larger image below (zig-zag).
                const flip = i % 2 === 1;
                return (
                  <li key={p.id} data-card data-fx="slide" className={i % 4 === 1 || i % 4 === 3 ? "xl:translate-y-10" : ""}>
                    <article className="group flex flex-col">
                      <Link href={href} aria-label={p.name}
                        className={`product-stage block overflow-hidden sm:order-none sm:mt-0 sm:aspect-[4/5] ${flip ? "order-2 mt-6 aspect-[3/4]" : "aspect-[4/5]"}`}>
                        <StageMark />
                        {p.image ? (
                          <Image data-parallax src={p.image.url} alt={p.image.alt || p.name} fill sizes="(min-width: 1280px) 24vw, (min-width: 1024px) 31vw, (min-width: 640px) 48vw, 92vw"
                            className="image-float object-contain px-[9%] pt-[8%] pb-[11%] drop-shadow-[0_10px_18px_rgb(0_0_0/0.25)] transition-transform duration-700 ease-out group-hover:scale-[1.05]" />
                        ) : (
                          <span className="absolute inset-0 grid place-items-center font-heading text-[18px] tracking-widest text-navy/40 uppercase">Image coming soon</span>
                        )}
                        {!p.inStock && !p.quoteOnly && <span className="absolute top-3 left-3 bg-coal px-2 py-1 text-[11px] tracking-wider text-white uppercase">Made to order</span>}
                      </Link>
                      <div className={`sm:order-none sm:mt-5 ${flip ? "order-1" : "mt-5"}`}>
                      <div className="flex items-baseline justify-between gap-4">
                        {category && <p className="text-[11px] tracking-[0.24em] text-gold uppercase">{category}</p>}
                        {p.sizeLabel && <p className="text-[12px] text-silver-dim">{p.sizeLabel}</p>}
                      </div>
                      <h3 className="mt-2 font-heading text-[20px] leading-tight font-bold text-white">
                        <Link href={href} className="transition-colors hover:text-gold-soft">{p.name}</Link>
                      </h3>
                      <p className="mt-2 text-[14px]"><Price p={p} /></p>
                      {p.moq && <p className="mt-1 text-[12px] text-silver-dim">Minimum order {p.moq.toLocaleString("en-US")} {(p.unitLabel ?? "piece").toLowerCase()}s</p>}
                      <div className="mt-4 flex items-center gap-5 border-t border-white/10 pt-4 text-[12px] font-semibold tracking-[0.16em] uppercase">
                        <Link href={href} className="text-white transition-colors hover:text-gold-soft">View details →</Link>
                        <QuoteLink productId={p.id} className="text-silver-dim transition-colors hover:text-gold-soft">Get a quote</QuoteLink>
                      </div>
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </CollectionMotion>
    </section>
  );
}
