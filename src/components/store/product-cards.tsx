import Link from "next/link";
import Image from "@/components/store/store-image";
import type { ProductCardDTO } from "@/lib/catalogue-types";
import { discountPercent } from "@/lib/catalogue-types";
import { AddToCartButton } from "./add-to-cart-button";
import { ProductStage } from "./product-stage";
import { categoryLabel } from "./site-config";
import { formatMoney } from "@/lib/currency";

const href = (p: ProductCardDTO) => `/products/${p.slug}${p.variant ? `?variant=${p.variant.id}` : ""}`;

/**
 * Storefront product card (home rows, shop grid, related products).
 * Server component: only the quick-add button hydrates.
 */
export function ProductCard({ p, sizes = "(min-width:1280px) 20vw, (min-width:768px) 30vw, 50vw", eager = false }: { p: ProductCardDTO; sizes?: string; eager?: boolean }) {
  const v = p.variant;
  const off = v ? discountPercent(v.regularPrice, v.salePrice) : 0;
  return (
    <article className="group flex h-full flex-col">
      {/* Product photos are tall transparent cut-outs: shown whole (object-contain) on the stage, standing on its floor shadow. */}
      <ProductStage className="lift aspect-[4/5] rounded-[10px] border border-line">
        <Link href={href(p)} aria-label={p.name} className="absolute inset-0 transition-transform duration-500 ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.03]">
          {p.image && (
            <Image src={p.image.url} alt={p.name} fill sizes={sizes} loading={eager ? "eager" : "lazy"}
              className="object-contain px-[9%] pt-[8%] pb-[11%] drop-shadow-[0_10px_18px_rgb(0_0_0/0.18)]" />
          )}
        </Link>
        {off > 0 && <span className="absolute top-3 left-3 rounded-full bg-accent px-2.5 py-1 text-[12px] leading-none font-medium text-snow">Save {off}%</span>}
        {!p.inStock && <span className="absolute top-3 right-3 rounded-full bg-navy px-2.5 py-1 text-[12px] leading-none font-medium text-white">Sold out</span>}
        {/* Touch screens: a compact round button that is always visible. With a mouse: a full bar that slides up on hover/focus. */}
        <AddToCartButton p={p}
          labelClassName="hidden [@media(hover:hover)]:inline"
          className="absolute right-2 bottom-2 flex h-10 w-10 items-center justify-center gap-2 rounded-full bg-navy text-[13px] font-bold text-white uppercase shadow-md transition-all duration-300 hover:bg-accent hover:text-snow disabled:cursor-not-allowed disabled:bg-navy/50 [@media(hover:hover)]:left-2 [@media(hover:hover)]:w-auto [@media(hover:hover)]:translate-y-3 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:shadow-none [@media(hover:hover)]:group-focus-within:translate-y-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100" />
      </ProductStage>
      <div className="flex flex-1 flex-col pt-3.5">
        {p.categoryName && <p className="text-[12px] tracking-wider text-muted uppercase">{categoryLabel(p.categoryName)}</p>}
        <h3 className="mt-1 line-clamp-2 font-heading text-[15px] leading-tight font-bold text-heading md:text-[17px]">
          <Link href={href(p)} className="transition-colors hover:text-accent">{p.name}</Link>
        </h3>
        {v && (
          <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 text-[15px]">
            <span className="font-bold text-ink">{formatMoney(v.salePrice)}</span>
            {off > 0 && <span className="text-[13px] text-muted line-through">{formatMoney(v.regularPrice)}</span>}
            {v.label && <span className="text-[13px] text-muted">· {v.label}</span>}
          </p>
        )}
      </div>
    </article>
  );
}
