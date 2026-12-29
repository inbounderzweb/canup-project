import Link from "next/link";
import Image from "@/components/store/store-image";
import type { ShopCardDTO } from "@/lib/catalogue-types";
import { discountPercent } from "@/lib/catalogue-types";
import { formatMoneyExact } from "@/lib/currency";
import { AddToCartButton } from "./add-to-cart-button";
import { StarIcon } from "./icons";
import { StageMark } from "./product-stage";
import { WishlistButton } from "./wishlist-button";

/** Shop grid card: photo, heart, badge, rating (only once there are reviews), price and both actions. */
export function ShopCard({ p, eager = false }: { p: ShopCardDTO; eager?: boolean }) {
  const v = p.variant;
  const href = `/products/${p.slug}${v ? `?variant=${v.id}` : ""}`;
  const off = v ? discountPercent(v.regularPrice, v.salePrice) : 0;
  const badge = !p.inStock ? { text: "Sold out", cls: "bg-navy text-white" } : p.bestSeller ? { text: "Best Seller", cls: "bg-accent text-snow" } : off > 0 ? { text: `Save ${off}%`, cls: "bg-accent text-snow" } : null;
  const action = "inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg px-2 text-[13px] font-semibold whitespace-nowrap transition-colors";
  return (
    <article className="group @container relative flex h-full flex-col rounded-xl border border-line bg-surface p-2.5 transition-colors hover:border-line-strong">
      <Link href={href} aria-label={p.name} className="relative isolate block aspect-[1/1.05] overflow-hidden rounded-lg">
        <StageMark />
        {p.image && (
          <Image src={p.image.url} alt={p.name} fill sizes="(min-width:1280px) 18vw, (min-width:640px) 30vw, 46vw" loading={eager ? "eager" : "lazy"}
            className="object-contain px-2 pt-2 pb-1 transition-transform duration-500 ease-out group-hover:scale-[1.04]" />
        )}
      </Link>
      {badge && <span className={`absolute top-3.5 left-3.5 rounded-md px-2 py-1.5 text-[11px] leading-none font-bold @[220px]:text-[12px] ${badge.cls}`}>{badge.text}</span>}
      <WishlistButton productId={p.id} variantId={v?.id ?? null} className="absolute top-2 right-2 grid h-10 w-10 place-items-center text-ink transition-colors hover:text-accent disabled:opacity-60" />

      <div className="flex flex-1 flex-col px-1 pt-3 @[220px]:px-2.5">
        <h3 className="line-clamp-2 text-[15px] leading-snug font-semibold text-heading @[220px]:text-[16px]">
          <Link href={href} className="transition-colors hover:text-accent">{p.name}</Link>
        </h3>
        {p.rating && (
          <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-body">
            <StarIcon className="h-4 w-4 text-[#f5b301]" /><span className="sr-only">Rated </span>{p.rating.average.toFixed(1)} ({p.rating.count})
          </p>
        )}
        <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 text-[17px] font-bold text-ink">
          {v ? formatMoneyExact(v.salePrice) : "Price on request"}
          {v && off > 0 && <span className="text-[13px] font-normal text-muted line-through">{formatMoneyExact(v.regularPrice)}</span>}
        </p>
      </div>
      {/* Side by side when the card is wide enough, stacked on narrow phone cards */}
      <div className="mt-3 flex flex-col gap-2 @[220px]:flex-row">
        <AddToCartButton p={p} className={`${action} bg-accent text-snow hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-line-strong`} />
        <Link href={href} className={`${action} border border-line-strong text-ink hover:border-navy @[220px]:flex-[0.8]`}>View Details</Link>
      </div>
    </article>
  );
}
