import { Breadcrumb } from "./breadcrumb";

type Crumbs = React.ComponentProps<typeof Breadcrumb>["items"];

/**
 * Shop banner: the page title over the brand pattern, and the can photo behind a red arc on the right.
 * The photo is cut along the arc, so the band looks right in the dark and the light theme.
 */
export function ShopHero({ title, items }: { title: string; items: Crumbs }) {
  return (
    <div className="relative overflow-hidden bg-surface">
      <Breadcrumb title={title} items={items} />
      <svg aria-hidden="true" viewBox="0 0 716 160" className="pointer-events-none absolute inset-y-0 left-[max(56%,calc(100%-55rem))] h-full w-auto max-w-none">
        <clipPath id="shop-arc"><path d="M20 160 Q95 35 250 0 H716 V160 Z" /></clipPath>
        <image href="/images/shop/banner-cans.webp" width="716" height="160" clipPath="url(#shop-arc)" />
        <path d="M20 160 Q95 35 250 0 H322 Q122 40 27 160 Z" className="fill-accent" />
      </svg>
    </div>
  );
}
