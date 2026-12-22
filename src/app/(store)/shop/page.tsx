import { categoryLabel } from "@/components/store/site-config";
import type { Metadata } from "next";
import Link from "next/link";
import { getCategories, getCategoryProducts, getCollectionProducts, getShopPage, searchProducts } from "@/server/catalogue/queries";
import { Breadcrumb } from "@/components/store/breadcrumb";
import { ProductCard } from "@/components/store/product-cards";
import StoreImage from "@/components/store/store-image";
import { ChevronLeft, ChevronRight, SearchIcon } from "@/components/store/icons";

export const metadata: Metadata = {
  title: "Shop",
  description: "Shop Canup cans in bulk — aluminium, tin, beverage and custom cans with wholesale pricing.",
  alternates: { canonical: "/shop" },
};

const qs = (cat: string, page = 1) => {
  const p = new URLSearchParams();
  if (cat !== "all") p.set("cat", cat);
  if (page > 1) p.set("page", String(page));
  const s = p.toString();
  return `/shop${s ? `?${s}` : ""}`;
};

export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  const sp = await searchParams;
  const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const q = str(sp.q).trim().slice(0, 60);
  const categories = await getCategories();
  const known = new Set(["all", "featured", ...categories.map((c) => c.slug)]);
  const cat = known.has(str(sp.cat)) ? str(sp.cat) : "all";
  const page = Math.max(1, Number.parseInt(str(sp.page), 10) || 1);

  // Cover image per filter: the first product photo of that group.
  const [result, covers] = await Promise.all([
    q ? searchProducts(q, 40).then((items) => ({ items, page: 1, totalPages: 1, total: items.length })) : getShopPage(cat, page),
    Promise.all([
      getCollectionProducts("best-sellers", 1).then((p) => ({ slug: "featured", label: "Best Sellers", image: p[0]?.image?.url ?? null })),
      ...categories.map((c) => getCategoryProducts(c.slug, 1).then((p) => ({ slug: c.slug, label: categoryLabel(c.name), image: p[0]?.image?.url ?? null }))),
    ]),
  ]);
  // A group without products (no cover) is left out, so an empty "Best Sellers" or category never shows as a dead
  // circle; the one being viewed always stays. With nothing but "All Products" left, the row is not shown at all.
  const allFilters = [{ slug: "all", label: "All Products", image: null as string | null }, ...covers];
  const activeLabel = allFilters.find((f) => f.slug === cat)?.label ?? "All Products";
  const filters = allFilters.filter((f) => f.slug === "all" || f.image || f.slug === cat);

  return (
    <>
      <Breadcrumb title={q ? "Search results" : activeLabel} items={[{ label: "Home", href: "/" }, { label: "Shop", href: q || cat !== "all" ? "/shop" : undefined }, ...(q || cat !== "all" ? [{ label: q ? `“${q}”` : activeLabel }] : [])]} />

      <section className="container-page py-10 md:py-14">
        {!q && filters.length > 1 && (
          <nav aria-label="Categories" className="no-scrollbar -mx-4 mb-8 overflow-x-auto px-4 py-2 md:mx-0 md:mb-12 md:px-2">
            <ul className="flex min-w-max gap-5 md:grid md:min-w-0 md:gap-6" style={{ gridTemplateColumns: `repeat(${filters.length}, minmax(0, 1fr))` }}>
              {filters.map((f) => {
                const active = f.slug === cat;
                return (
                  <li key={f.slug} className="w-[96px] md:w-auto">
                    <Link href={qs(f.slug)} scroll={false} aria-current={active ? "page" : undefined} className="group flex flex-col items-center text-center outline-none">
                      <span className={`relative grid aspect-square w-full max-w-[220px] place-items-center overflow-hidden rounded-full bg-surface ring-offset-4 ring-offset-white transition-all ${active ? "ring-2 ring-accent" : "group-hover:ring-2 group-hover:ring-line-strong group-focus-visible:ring-2 group-focus-visible:ring-accent"}`}>
                        {f.image ? (
                          <StoreImage src={f.image} alt="" fill sizes="(min-width:768px) 16vw, 96px" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                        ) : (
                          <span className="font-heading text-[22px] font-extrabold text-navy uppercase md:text-[34px]">{f.slug === "all" ? "All" : f.label.split(" ")[0]}</span>
                        )}
                      </span>
                      <span className={`mt-3 font-heading text-[15px] leading-tight font-bold uppercase md:text-[19px] ${active ? "text-accent" : "text-heading"}`}>{f.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}

        <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-5">
          {q ? (
            <p className="flex items-center gap-2 text-[15px] text-body"><SearchIcon className="h-5 w-5" />Results for <strong className="text-ink">“{q}”</strong></p>
          ) : (
            <p className="text-[15px] text-body">Showing <strong className="text-ink">{activeLabel}</strong></p>
          )}
          <div className="flex items-center gap-4">
            {q && <Link href="/shop" className="link-underline text-[14px]">Clear search</Link>}
            <p className="font-heading text-[18px] font-bold text-heading">{result.total} {result.total === 1 ? "product" : "products"}</p>
          </div>
        </div>

        {result.items.length === 0 ? (
          <div className="py-20 text-center">
            <p className="font-heading text-[28px] font-bold text-heading">No products found</p>
            <p className="mt-2 text-body">Try another category or search term.</p>
            <Link href="/shop" className="btn btn-accent mt-6">Browse all products</Link>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-6 md:gap-y-10 xl:grid-cols-4">
            {result.items.map((p, i) => (
              <li key={p.id} className="reveal"><ProductCard p={p} eager={i < 4} sizes="(min-width:1280px) 24vw, (min-width:768px) 31vw, 50vw" /></li>
            ))}
          </ul>
        )}
        {!q && result.totalPages > 1 && <Pagination cat={cat} page={result.page} totalPages={result.totalPages} />}
      </section>
    </>
  );
}

function Pagination({ cat, page, totalPages }: { cat: string; page: number; totalPages: number }) {
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter((n) => n === 1 || n === totalPages || Math.abs(n - page) <= 1);
  const base = "grid h-11 min-w-11 place-items-center rounded-full border px-3 text-[15px] font-bold transition-colors";
  const idle = `${base} border-line text-ink hover:border-navy`;
  return (
    <nav aria-label="Pagination" className="mt-14 flex flex-wrap items-center justify-center gap-2">
      {page > 1 && <Link href={qs(cat, page - 1)} className={idle} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></Link>}
      {pages.map((n, i) => (
        <span key={n} className="flex items-center gap-2">
          {i > 0 && n - pages[i - 1] > 1 && <span className="px-1 text-muted">…</span>}
          <Link href={qs(cat, n)} aria-current={n === page ? "page" : undefined}
            className={n === page ? `${base} border-navy bg-navy text-white` : idle}>{n}</Link>
        </span>
      ))}
      {page < totalPages && <Link href={qs(cat, page + 1)} className={idle} aria-label="Next page"><ChevronRight className="h-4 w-4" /></Link>}
    </nav>
  );
}
