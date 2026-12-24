import "server-only";
import { Types } from "mongoose";
import { db } from "@/server/db";
import { Brand, Category, Inventory, Product } from "@/server/models";
import type { CanType } from "@/server/catalogue/can-config";
import { blankB2B, type B2BForm, type ProductFormData, type VariantForm } from "./product-form-types";

export const PAGE_SIZE = 10;
export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export type AdminProductRow = { id: string; name: string; slug: string; status: string; image: string | null; variants: number; minPrice: number | null; categories: string[]; updatedAt: string };

export async function listProducts(opts: { q?: string; status?: string; categoryId?: string; page: number; size?: number; sort?: Record<string, 1 | -1> }) {
  const size = opts.size ?? PAGE_SIZE;
  await db();
  const filter: Record<string, unknown> = {};
  if (opts.status === "ARCHIVED") filter.deletedAt = { $ne: null };
  else { filter.deletedAt = null; if (["DRAFT", "ACTIVE"].includes(opts.status ?? "")) filter.status = opts.status; }
  if (opts.categoryId && /^[a-f0-9]{24}$/.test(opts.categoryId)) filter.categoryIds = new Types.ObjectId(opts.categoryId);
  if (opts.q) { const re = new RegExp(escapeRe(opts.q), "i"); filter.$or = [{ name: re }, { "variants.sku": re }, { inspiredByName: re }]; }
  const [total, rows, cats] = await Promise.all([
    Product.countDocuments(filter),
    Product.find(filter, "name slug status images primaryImageId variants.isActive minSalePrice categoryIds updatedAt").sort(opts.sort ?? { updatedAt: -1, _id: -1 }).skip((opts.page - 1) * size).limit(size).lean(),
    Category.find({}, "name").lean(),
  ]);
  const catName = new Map((cats as unknown as { _id: Types.ObjectId; name: string }[]).map((c) => [String(c._id), c.name]));
  type R = { _id: Types.ObjectId; name: string; slug: string; status: string; images: { _id: Types.ObjectId; url: string }[]; primaryImageId?: Types.ObjectId; variants: { isActive: boolean }[]; minSalePrice?: number; categoryIds: Types.ObjectId[]; updatedAt: Date };
  const items: AdminProductRow[] = (rows as unknown as R[]).map((p) => ({
    id: String(p._id), name: p.name, slug: p.slug, status: p.status,
    image: (p.images.find((i) => String(i._id) === String(p.primaryImageId)) ?? p.images[0])?.url ?? null,
    variants: p.variants.filter((v) => v.isActive).length, minPrice: p.minSalePrice ?? null,
    categories: p.categoryIds.map((c) => catName.get(String(c))).filter((x): x is string => !!x), updatedAt: p.updatedAt.toISOString(),
  }));
  return { items, total, pages: Math.max(1, Math.ceil(total / size)) };
}

export type { SpecValue, TierForm, VariantForm, B2BForm, ProductFormData } from "./product-form-types";
export { blankB2B, blankVariant } from "./product-form-types";

export async function getCategoryOptions() {
  await db();
  return ((await Category.find({ deletedAt: null }, "name").sort({ name: 1 }).lean()) as unknown as { _id: Types.ObjectId; name: string }[]).map((c) => ({ id: String(c._id), name: c.name }));
}

export async function getProductForm(id: string): Promise<ProductFormData | null> {
  if (!/^[a-f0-9]{24}$/.test(id)) return null;
  await db();
  type V = { _id: Types.ObjectId; sku: string; label: string; sizeValue?: number; regularPrice: number; salePrice: number; isActive: boolean; sortOrder: number; priceTiers?: { minQty: number; maxQty?: number | null; price: number }[]; attributes?: VariantForm["attributes"] };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- stored b2b sub-document, read defensively field by field below
  type P = { _id: Types.ObjectId; videoUrl?: string; name: string; slug: string; subtitle?: string; status: ProductFormData["status"]; productCode?: string; canType?: CanType | null; brandId?: Types.ObjectId | null; categoryIds: Types.ObjectId[]; description?: string; shortDescription?: string; specs?: ProductFormData["specs"]; customFields?: { label: string; value?: string }[]; tags?: string[]; applications?: string[]; b2b?: Record<string, any>; seo?: { title?: string; description?: string; keywords?: string[] }; variants: V[]; images: { _id: Types.ObjectId; url: string; alt?: string; width: number; height: number; sortOrder: number }[]; reviewIssues?: string[] };
  const p = (await Product.findById(id).lean()) as unknown as P | null;
  if (!p) return null;
  const inv = (await Inventory.find({ productId: p._id }).lean()) as unknown as { variantId: Types.ObjectId; tracked: boolean; onHand: number; reserved: number; manualAvailability: "IN_STOCK" | "OUT_OF_STOCK"; lowStockThreshold?: number; allowBackorder?: boolean }[];
  const invBy = new Map(inv.map((i) => [String(i.variantId), i]));
  const brand = p.brandId ? ((await Brand.findById(p.brandId, "name").lean()) as unknown as { name: string } | null) : null;
  const d = blankB2B(), b = p.b2b;
  const b2b: B2BForm = !b ? { ...d, moq: 1 } : {
    unit: b.unit ?? d.unit, moq: b.moq ?? 1, gstRate: b.gstRate ?? undefined, priceIncludesGst: b.priceIncludesGst ?? true, sampleAvailable: !!b.sampleAvailable, customQuoteRequired: !!b.customQuoteRequired,
    packaging: { unitsPerBox: b.packaging?.unitsPerBox, boxesPerCarton: b.packaging?.boxesPerCarton, cartonLengthMm: b.packaging?.cartonLengthMm, cartonWidthMm: b.packaging?.cartonWidthMm, cartonHeightMm: b.packaging?.cartonHeightMm, cartonGrossWeightKg: b.packaging?.cartonGrossWeightKg, type: b.packaging?.type ?? "", leadTimeDays: b.packaging?.leadTimeDays, dispatchLocation: b.packaging?.dispatchLocation ?? "", deliveryAvailability: b.packaging?.deliveryAvailability ?? "", customPackaging: !!b.packaging?.customPackaging },
    customization: { printing: !!b.customization?.printing, logo: !!b.customization?.logo, colour: !!b.customization?.colour, size: !!b.customization?.size, design: !!b.customization?.design, printMethod: b.customization?.printMethod ?? "", moq: b.customization?.moq, charges: b.customization?.chargesPaise != null ? b.customization.chargesPaise / 100 : undefined },
    order: { bulkEnabled: b.order?.bulkEnabled ?? true, maxQty: b.order?.maxQty, increment: b.order?.increment ?? 1, negotiation: !!b.order?.negotiation, rfq: !!b.order?.rfq, expectedDelivery: b.order?.expectedDelivery ?? "", enquiryEnabled: b.order?.enquiryEnabled ?? true },
  };
  return {
    id: String(p._id), name: p.name, slug: p.slug, subtitle: p.subtitle ?? "", status: p.status, productCode: p.productCode ?? "", canType: p.canType ?? "", brandName: brand?.name ?? "",
    categoryIds: p.categoryIds.map(String), description: p.description ?? "", shortDescription: p.shortDescription ?? "", videoUrl: p.videoUrl ?? "",
    specs: p.specs ?? {}, customFields: (p.customFields ?? []).map((c) => ({ label: c.label, value: c.value ?? "" })), tags: p.tags ?? [], applications: p.applications ?? [], b2b,
    seo: { title: p.seo?.title ?? "", description: p.seo?.description ?? "", keywords: p.seo?.keywords ?? [] },
    variants: [...p.variants].sort((a, b) => a.sortOrder - b.sortOrder).map((v) => {
      const i = invBy.get(String(v._id));
      const mrp = v.regularPrice > v.salePrice ? v.regularPrice / 100 : 0; // stored MRP equals the price when none was given
      return {
        id: String(v._id), sku: v.sku, label: v.label, sizeValue: v.sizeValue, regularPrice: mrp, salePrice: v.salePrice / 100,
        priceTiers: (v.priceTiers ?? []).map((t) => ({ minQty: t.minQty, maxQty: t.maxQty ?? null, price: t.price / 100 })), attributes: v.attributes ?? {},
        isActive: v.isActive, tracked: i?.tracked ?? false, onHand: i?.onHand ?? 0, availability: i?.manualAvailability ?? "OUT_OF_STOCK", reserved: i?.reserved ?? 0,
        lowStockThreshold: i?.lowStockThreshold ?? 5, allowBackorder: i?.allowBackorder ?? false,
      };
    }),
    images: [...p.images].sort((a, b) => a.sortOrder - b.sortOrder).map((i) => ({ id: String(i._id), url: i.url, alt: i.alt ?? "", width: i.width, height: i.height })),
    reviewIssues: p.reviewIssues ?? [],
    legacy: !p.canType && !p.b2b,
  };
}
