import "server-only";
import { Types } from "mongoose";
import { db } from "../db";
import { Category, Inventory, Product, ProductCollection } from "../models";
import type { CategoryDTO, HomeProductDTO, ImageDTO, ProductCardDTO, ProductDetailDTO, VariantDTO, ShopCardDTO, ShopFacets } from "@/lib/catalogue-types";
import type { ShopState } from "@/lib/shop-query";
import { CAN_TYPES, UNIT_LABEL } from "./can-config";
import { youtubeId } from "@/lib/youtube";

// Narrow shapes of what we read (keeps tsc fast; Mongoose's inferred lean types are very deep).
type LeanImage = { _id: Types.ObjectId; variantId?: Types.ObjectId | null; url: string; width: number; height: number; alt?: string; sortOrder: number };
type LeanVariant = { _id: Types.ObjectId; sku: string; label: string; sizeValue?: number | null; regularPrice: number; salePrice: number; isActive: boolean; sortOrder: number };
type LeanProduct = {
  _id: Types.ObjectId; legacyId?: string; slug: string; name: string; subtitle?: string; description?: string;
  primaryCategoryId?: Types.ObjectId | null; inspiredByName?: string; notes?: { top: string[]; middle: string[]; base: string[] };
  variants: LeanVariant[]; images: LeanImage[]; primaryImageId?: Types.ObjectId | null; seo?: { title?: string; description?: string }; videoUrl?: string;
};
type LeanInventory = { variantId: Types.ObjectId; tracked: boolean; manualAvailability: string; onHand: number; reserved: number };

const PUBLIC = { status: "ACTIVE", deletedAt: null } as const;
const CARD_FIELDS = "slug name primaryCategoryId variants images primaryImageId";

async function categoryNames(): Promise<Map<string, CategoryDTO>> {
  const cats = (await Category.find({ status: "ACTIVE", deletedAt: null }).sort({ sortOrder: 1 }).lean()) as unknown as { _id: Types.ObjectId; slug: string; name: string }[];
  return new Map(cats.map((c) => [String(c._id), { id: String(c._id), slug: c.slug, name: c.name }]));
}

async function availability(variantIds: Types.ObjectId[]): Promise<Map<string, boolean>> {
  const rows = (await Inventory.find({ variantId: { $in: variantIds } }, "variantId tracked manualAvailability onHand reserved").lean()) as unknown as LeanInventory[];
  return new Map(rows.map((r) => [String(r.variantId), r.tracked ? r.onHand - r.reserved > 0 : r.manualAvailability === "IN_STOCK"]));
}

const toImage = (i: LeanImage | undefined, alt: string): ImageDTO | null => (i ? { url: i.url, width: i.width, height: i.height, alt: i.alt || alt } : null);

function toVariant(p: LeanProduct, v: LeanVariant, stock: Map<string, boolean>): VariantDTO {
  const img = p.images.find((i) => i.variantId && String(i.variantId) === String(v._id));
  return {
    id: String(v._id), sku: v.sku, label: v.label, sizeValue: v.sizeValue ?? null,
    regularPrice: v.regularPrice, salePrice: v.salePrice, inStock: stock.get(String(v._id)) ?? false, image: toImage(img, p.name),
  };
}

const sellable = (p: LeanProduct) => [...p.variants].filter((v) => v.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
const mainImage = (p: LeanProduct) => p.images.find((i) => String(i._id) === String(p.primaryImageId)) ?? [...p.images].sort((a, b) => a.sortOrder - b.sortOrder)[0];

function toCard(p: LeanProduct, cats: Map<string, CategoryDTO>, stock: Map<string, boolean>): ProductCardDTO {
  const variants = sellable(p).map((v) => toVariant(p, v, stock));
  return {
    id: String(p._id), slug: p.slug, name: p.name,
    categoryName: p.primaryCategoryId ? cats.get(String(p.primaryCategoryId))?.name ?? null : null,
    image: toImage(mainImage(p), p.name),
    variant: variants[0] ?? null,
    inStock: variants.some((v) => v.inStock),
  };
}

async function cards(products: LeanProduct[]): Promise<ProductCardDTO[]> {
  const [cats, stock] = await Promise.all([categoryNames(), availability(products.flatMap((p) => p.variants.map((v) => v._id)))]);
  return products.map((p) => toCard(p, cats, stock));
}

export async function getCategories(): Promise<CategoryDTO[]> {
  await db();
  return [...(await categoryNames()).values()];
}

/** Products of a merchandising collection (e.g. "best-sellers"), in curated order. */
export async function getCollectionProducts(key: string, limit = 8): Promise<ProductCardDTO[]> {
  await db();
  const col = (await ProductCollection.findOne({ key, status: "ACTIVE" }).lean()) as unknown as { productIds: Types.ObjectId[] } | null;
  if (!col) return [];
  const ids = col.productIds.slice(0, limit * 2);
  const found = (await Product.find({ _id: { $in: ids }, ...PUBLIC }, CARD_FIELDS).lean()) as unknown as LeanProduct[];
  const byId = new Map(found.map((p) => [String(p._id), p]));
  return cards(ids.map((id) => byId.get(String(id))).filter((p): p is LeanProduct => !!p).slice(0, limit));
}

/** A category and its direct sub-categories (e.g. Consumables › Cans, Containers, Leads), or null if it doesn't exist. */
async function categoryWithChildren(slug: string): Promise<Types.ObjectId[] | null> {
  const cat = (await Category.findOne({ slug, status: "ACTIVE", deletedAt: null }, "_id").lean()) as unknown as { _id: Types.ObjectId } | null;
  if (!cat) return null;
  const kids = (await Category.find({ parentId: cat._id, status: "ACTIVE", deletedAt: null }, "_id").lean()) as unknown as { _id: Types.ObjectId }[];
  return [cat._id, ...kids.map((k) => k._id)];
}

export async function getCategoryProducts(categorySlug: string, limit = 8): Promise<ProductCardDTO[]> {
  await db();
  const ids = await categoryWithChildren(categorySlug);
  if (!ids) return [];
  const found = (await Product.find({ categoryIds: { $in: ids }, ...PUBLIC }, CARD_FIELDS).sort({ legacyId: 1, _id: 1 }).limit(limit).lean()) as unknown as LeanProduct[];
  return cards(found);
}

/** Related products for a product page: same category first, topped up with best sellers. Never includes the product itself. */
export async function getRelatedProducts(productId: string, categorySlug: string | null, limit = 12): Promise<ProductCardDTO[]> {
  const seen = new Set<string>([productId]);
  const out: ProductCardDTO[] = [];
  const add = (list: ProductCardDTO[]) => { for (const c of list) if (!seen.has(c.id) && out.length < limit) { seen.add(c.id); out.push(c); } };
  if (categorySlug) add(await getCategoryProducts(categorySlug, limit + 1));
  if (out.length < limit) add(await getCollectionProducts("best-sellers", limit + 1));
  return out;
}

const SHOP_PAGE_SIZE = 12;
type ShopLean = LeanProduct & { categoryIds?: Types.ObjectId[]; tags?: string[]; ratingAverage?: number; ratingCount?: number; legacyId?: string; createdAt?: Date };

/**
 * Shop grid with its filters. The category's products are read once and filtered here, so the counts beside each filter
 * always match the grid. Fine for a catalogue of hundreds; move the filtering into MongoDB if it grows to thousands.
 */
export async function getShopListing(s: ShopState): Promise<{ items: ShopCardDTO[]; total: number; page: number; totalPages: number; facets: ShopFacets }> {
  await db();
  const [col, catRows] = await Promise.all([
    ProductCollection.findOne({ key: "best-sellers", status: "ACTIVE" }).lean() as unknown as Promise<{ productIds: Types.ObjectId[] } | null>,
    Category.find({ status: "ACTIVE", deletedAt: null }, "name slug parentId").sort({ sortOrder: 1 }).lean() as unknown as Promise<{ _id: Types.ObjectId; name: string; slug: string; parentId?: Types.ObjectId | null }[]>,
  ]);
  const best = new Map((col?.productIds ?? []).map((id, i) => [String(id), i]));

  const query: Record<string, unknown> = { ...PUBLIC };
  if (s.cat === "featured") query._id = { $in: col?.productIds ?? [] };
  else {
    // Consumables includes its sub-categories; an unknown category shows everything (as the page's title does).
    // Worked out from the rows above rather than asked again: each question to the database costs a round trip.
    const cat = catRows.find((c) => c.slug === s.cat);
    if (cat) query.categoryIds = { $in: catRows.filter((c) => c === cat || String(c.parentId) === String(cat._id)).map((c) => c._id) };
  }
  const lean = (await Product.find(query, `${CARD_FIELDS} categoryIds tags ratingAverage ratingCount legacyId createdAt`).lean()) as unknown as ShopLean[];

  const needle = s.q.toLowerCase();
  const scope = needle ? lean.filter((p) => [p.name, ...(p.tags ?? []), ...p.variants.map((v) => v.sku)].some((t) => t.toLowerCase().includes(needle))) : lean;
  const rows = (await cards(scope)).map((card, i) => ({ card, p: scope[i], price: card.variant?.salePrice ?? 0, cats: new Set((scope[i].categoryIds ?? []).map(String)) }));

  // Counts are for the whole category (and search), before the filters themselves are applied.
  const parents = new Set(catRows.map((c) => String(c.parentId ?? "")));
  const tagCount = new Map<string, number>();
  rows.forEach((r) => new Set(r.p.tags ?? []).forEach((t) => tagCount.set(t, (tagCount.get(t) ?? 0) + 1)));
  const inStock = rows.filter((r) => r.card.inStock).length;
  const facets: ShopFacets = {
    inStock, outOfStock: rows.length - inStock,
    types: catRows.filter((c) => !parents.has(String(c._id))).map((c) => ({ value: c.slug, label: c.name, count: rows.filter((r) => r.cats.has(String(c._id))).length })).filter((t) => t.count > 0),
    tags: [...tagCount].map(([value, count]) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1), count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)).slice(0, 12),
  };

  const typeIds = catRows.filter((c) => s.types.includes(c.slug)).map((c) => String(c._id));
  const shown = rows.filter((r) =>
    (s.min == null || r.price >= Math.round(s.min * 100)) && (s.max == null || r.price <= Math.round(s.max * 100))
    && (s.stock.length !== 1 || r.card.inStock === (s.stock[0] === "in"))
    && (!s.types.length || typeIds.some((id) => r.cats.has(id)))
    && (!s.tags.length || s.tags.some((t) => r.p.tags?.includes(t))));

  type R = (typeof rows)[number];
  const rank = (r: R) => best.get(r.card.id) ?? Number.MAX_SAFE_INTEGER;
  const featured = (a: R, b: R) => rank(a) - rank(b) || Number(a.p.legacyId ?? 999_999) - Number(b.p.legacyId ?? 999_999) || a.card.id.localeCompare(b.card.id);
  const by: Record<ShopState["sort"], (a: R, b: R) => number> = {
    featured,
    "price-asc": (a, b) => a.price - b.price || featured(a, b),
    "price-desc": (a, b) => b.price - a.price || featured(a, b),
    newest: (a, b) => Number(b.p.createdAt ?? 0) - Number(a.p.createdAt ?? 0),
    name: (a, b) => a.card.name.localeCompare(b.card.name),
  };
  shown.sort(by[s.sort]);

  const totalPages = Math.max(1, Math.ceil(shown.length / SHOP_PAGE_SIZE));
  const page = Math.min(s.page, totalPages);
  const items = shown.slice((page - 1) * SHOP_PAGE_SIZE, page * SHOP_PAGE_SIZE).map((r): ShopCardDTO => ({
    ...r.card, bestSeller: best.has(r.card.id), rating: r.p.ratingCount ? { average: r.p.ratingAverage ?? 0, count: r.p.ratingCount } : null,
  }));
  return { items, total: shown.length, page, totalPages, facets };
}

export async function getProductBySlug(slug: string): Promise<ProductDetailDTO | null> {
  await db();
  const p = (await Product.findOne({ slug, ...PUBLIC }).lean()) as unknown as LeanProduct | null;
  if (!p) return null;
  const [cats, stock] = await Promise.all([categoryNames(), availability(p.variants.map((v) => v._id))]);
  const card = toCard(p, cats, stock);
  const cat = p.primaryCategoryId ? cats.get(String(p.primaryCategoryId)) : undefined;
  const gallery = [...p.images].filter((i) => !i.variantId).sort((a, b) => a.sortOrder - b.sortOrder);
  return {
    ...card,
    description: p.description ?? null,
    subtitle: p.subtitle ?? null,
    categorySlug: cat?.slug ?? null,
    inspiredByName: p.inspiredByName ?? null,
    notes: p.notes ?? { top: [], middle: [], base: [] },
    images: gallery.map((i) => toImage(i, p.name)!).filter(Boolean),
    variants: sellable(p).map((v) => toVariant(p, v, stock)),
    seoTitle: p.seo?.title ?? null,
    seoDescription: p.seo?.description ?? null,
    videoId: p.videoUrl ? youtubeId(p.videoUrl) : null,
  };
}

/** Legacy /product-details/:pid?vid= → new slug (+ variant id) for 301 redirects. */
export async function resolveLegacyProduct(pid: string, vid?: string | null) {
  await db();
  const p = (await Product.findOne({ legacyId: pid, deletedAt: null }, "slug variants._id variants.legacyId").lean()) as unknown as
    | { slug: string; variants: { _id: Types.ObjectId; legacyId?: string }[] } | null;
  if (!p) return null;
  const variant = vid ? p.variants.find((v) => v.legacyId === vid) : undefined;
  return { slug: p.slug, variantId: variant ? String(variant._id) : null };
}

/** Header search: prefix/substring match on name, inspiration, SKU. Escaped regex, max 10 results. */
export async function searchProducts(q: string, limit = 10): Promise<ProductCardDTO[]> {
  const term = q.trim().slice(0, 60);
  if (!term) return [];
  await db();
  const rx = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const found = (await Product.find({ ...PUBLIC, $or: [{ name: rx }, { inspiredByName: rx }, { "variants.sku": rx }] }, CARD_FIELDS).limit(limit).lean()) as unknown as LeanProduct[];
  return cards(found);
}

// ── Homepage catalogue (read-only view over the same admin-managed products) ──
type LeanHomeProduct = LeanProduct & {
  canType?: string | null;
  specs?: { capacity?: { value?: number; unit?: string } } | null;
  b2b?: { unit?: string; moq?: number; customQuoteRequired?: boolean } | null;
};

/** Active products for the homepage collection, newest first, with the B2B details the cards show. */
export async function getHomeCatalogue(limit = 12): Promise<HomeProductDTO[]> {
  await db();
  const found = (await Product.find(PUBLIC, `${CARD_FIELDS} canType specs b2b`).sort({ _id: -1 }).limit(limit).lean()) as unknown as LeanHomeProduct[];
  const base = await cards(found);
  return base.map((card, i) => {
    const p = found[i];
    const cap = p.specs?.capacity;
    const unit = p.b2b?.unit as keyof typeof UNIT_LABEL | undefined;
    return {
      ...card,
      canTypeLabel: CAN_TYPES.find((t) => t.value === p.canType)?.label ?? null,
      sizeLabel: cap?.value ? `${cap.value} ${cap.unit ?? ""}`.trim() : card.variant?.label || null,
      moq: p.b2b?.moq && p.b2b.moq > 1 ? p.b2b.moq : null,
      unitLabel: unit ? UNIT_LABEL[unit] ?? null : null,
      quoteOnly: !!p.b2b?.customQuoteRequired,
    };
  });
}

/** Active product names for the homepage quotation form's product picker. */
export async function getQuoteProductOptions(limit = 300): Promise<{ id: string; name: string }[]> {
  await db();
  const rows = (await Product.find(PUBLIC, "name").sort({ name: 1 }).limit(limit).lean()) as unknown as { _id: Types.ObjectId; name: string }[];
  return rows.map((r) => ({ id: String(r._id), name: r.name }));
}
