import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, GearIcon, GridIcon, LayersIcon } from "@/components/store/icons";
import { ShopCard } from "@/components/store/shop-card";
import { ShopHero } from "@/components/store/shop-hero";
import { ShopView } from "@/components/store/shop-view";
import { CONSUMABLE_LINKS, categoryLabel } from "@/components/store/site-config";
import { activeFilters, parseShop, shopHref, type ShopState } from "@/lib/shop-query";
import { getCategories, getShopListing } from "@/server/catalogue/queries";

export const metadata: Metadata = {
  title: "Shop",
  description: "Shop Canup can sealing machines and consumables: cans, containers and leads, with wholesale pricing.",
  alternates: { canonical: "/shop" },
};

const TABS = [
  { cat: "all", title: "All Products", text: "Browse everything", Icon: GridIcon },
  { cat: "machines", title: "Machines", text: "Can sealing & more", Icon: GearIcon },
  { cat: "consumables", title: "Consumables", text: "Cans, containers & leads", Icon: LayersIcon },
];
const CONSUMABLES = ["consumables", ...CONSUMABLE_LINKS.map((c) => c.href.split("cat=")[1])];

export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  const [sp, categories] = await Promise.all([searchParams, getCategories()]);
  const state = parseShop(sp);
  const current = categories.find((c) => c.slug === state.cat);
  if (!current && state.cat !== "featured") state.cat = "all";
  const { items, total, page, totalPages, facets } = await getShopListing(state);
  const title = current ? categoryLabel(current.name) : state.cat === "featured" ? "Best Sellers" : "All Products";
  const noun = current ? title : "Products";
  const tab = CONSUMABLES.includes(state.cat) ? "consumables" : state.cat;
  const narrowed = !!state.q || activeFilters(state) > 0;

  return (
    <>
      <ShopHero title={title} items={[{ label: "Home", href: "/" }, { label: "Shop", href: state.cat !== "all" ? "/shop" : undefined }, ...(state.cat !== "all" ? [{ label: title }] : [])]} />

      <section className="container-page pt-6 pb-4 md:pt-9">
        <nav aria-label="Product groups" className="mb-6 md:mb-8">
          <ul className="grid grid-cols-3 gap-2.5 md:gap-6">
            {TABS.map(({ cat, title: name, text, Icon }) => {
              const active = cat === tab;
              return (
                <li key={cat}>
                  <Link href={shopHref({ cat })} scroll={false} aria-current={active ? "page" : undefined}
                    className={`flex h-full flex-col items-center justify-center gap-2 rounded-xl border-2 px-2 py-3.5 text-center transition-colors md:flex-row md:gap-5 md:py-3 md:text-left xl:gap-7 ${active ? "border-accent bg-accent/8" : "border-line bg-surface hover:border-line-strong"}`}>
                    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full md:h-16 md:w-16 ${active ? "bg-accent/12 text-accent" : "bg-ink/6 text-ink"}`}><Icon className="h-6 w-6 md:h-9 md:w-9" /></span>
                    <span>
                      <span className={`block text-[13px] leading-tight font-semibold md:text-[17px] xl:text-[20px] ${active ? "text-accent" : "text-heading"}`}>{name}</span>
                      <span className="mt-1 hidden text-[14px] text-body md:block xl:text-[15px]">{text}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <ShopView key={state.cat} state={state} facets={facets} total={total} noun={noun}>
          {items.length === 0 ? (
            <div className="rounded-xl border border-line bg-surface px-6 py-16 text-center">
              <p className="font-heading text-[24px] font-bold text-heading">{narrowed ? "Nothing matches" : "Nothing here yet"}</p>
              <p className="mt-2 text-body">{narrowed ? "Try removing a filter or changing your search." : `We’re still adding ${noun.toLowerCase()}. Have a look at everything else.`}</p>
              <Link href={narrowed ? shopHref({ cat: state.cat }) : "/shop"} className="btn btn-accent mt-6">{narrowed ? "Clear filters" : "Browse all products"}</Link>
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-2 min-[1120px]:grid-cols-3 xl:grid-cols-4 xl:gap-5">
              {items.map((p, i) => <li key={p.id}><ShopCard p={p} eager={i < 4} /></li>)}
            </ul>
          )}
          {totalPages > 1 && <Pagination state={state} page={page} totalPages={totalPages} />}
        </ShopView>
      </section>
    </>
  );
}

function Pagination({ state, page, totalPages }: { state: ShopState; page: number; totalPages: number }) {
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter((n) => n === 1 || n === totalPages || Math.abs(n - page) <= 1);
  const base = "grid h-11 min-w-11 place-items-center rounded-lg border px-3 text-[15px] font-bold transition-colors";
  const idle = `${base} border-line-strong text-ink hover:border-navy`;
  const to = (n: number) => shopHref({ ...state, page: n });
  return (
    <nav aria-label="Pagination" className="mt-10 flex flex-wrap items-center justify-center gap-2">
      {page > 1 && <Link href={to(page - 1)} className={idle} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></Link>}
      {pages.map((n, i) => (
        <span key={n} className="flex items-center gap-2">
          {i > 0 && n - pages[i - 1] > 1 && <span className="px-1 text-muted">…</span>}
          <Link href={to(n)} aria-current={n === page ? "page" : undefined} className={n === page ? `${base} border-accent bg-accent text-snow` : idle}>{n}</Link>
        </span>
      ))}
      {page < totalPages && <Link href={to(page + 1)} className={idle} aria-label="Next page"><ChevronRight className="h-4 w-4" /></Link>}
    </nav>
  );
}
