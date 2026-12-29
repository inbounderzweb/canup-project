// The shop's filters live in the URL (shareable, work with Back). Shared by the page (server) and its controls (browser).
export const SORTS = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "newest", label: "Newest" },
  { value: "name", label: "Name: A to Z" },
] as const;
export type ShopSort = (typeof SORTS)[number]["value"];

export type ShopState = {
  cat: string; q: string;
  min: number | null; max: number | null; // whole or decimal dollars, as typed
  stock: string[]; // "in" / "out"; none or both = everything
  types: string[]; // category slugs
  tags: string[];
  sort: ShopSort; page: number;
};

/** Every URL key except the category: changing these refreshes the grid in place (src/instrumentation-client.ts). */
export const FILTER_KEYS = ["q", "min", "max", "stock", "type", "tag", "sort", "page"] as const;

type Raw = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const list = (v: string | string[] | undefined) => [...new Set((Array.isArray(v) ? v : [v ?? ""]).map((s) => s.trim().slice(0, 60)).filter(Boolean))].slice(0, 20);
const amount = (v: string) => { const n = Number.parseFloat(v); return Number.isFinite(n) && n >= 0 ? Math.min(n, 10_000_000) : null; };

export function parseShop(sp: Raw): ShopState {
  const sort = one(sp.sort);
  return {
    cat: one(sp.cat) || "all", q: one(sp.q).trim().slice(0, 60),
    min: amount(one(sp.min)), max: amount(one(sp.max)),
    stock: list(sp.stock).filter((s) => s === "in" || s === "out"), types: list(sp.type), tags: list(sp.tag),
    sort: SORTS.find((s) => s.value === sort)?.value ?? "featured",
    page: Math.max(1, Number.parseInt(one(sp.page), 10) || 1),
  };
}

export function shopHref(s: Partial<ShopState>): string {
  const p = new URLSearchParams();
  if (s.cat && s.cat !== "all") p.set("cat", s.cat);
  if (s.q) p.set("q", s.q);
  if (s.min != null) p.set("min", String(s.min));
  if (s.max != null) p.set("max", String(s.max));
  s.stock?.forEach((v) => p.append("stock", v));
  s.types?.forEach((v) => p.append("type", v));
  s.tags?.forEach((v) => p.append("tag", v));
  if (s.sort && s.sort !== "featured") p.set("sort", s.sort);
  if (s.page && s.page > 1) p.set("page", String(s.page));
  const q = p.toString();
  return `/shop${q ? `?${q}` : ""}`;
}

/** Filters in use (search and sorting not counted): the number on the phone's Filters button. */
export const activeFilters = (s: ShopState) => (s.min != null || s.max != null ? 1 : 0) + s.stock.length + s.types.length + s.tags.length;
