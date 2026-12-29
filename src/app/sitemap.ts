import type { MetadataRoute } from "next";
import { db } from "@/server/db";
import { Product } from "@/server/models";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // The DB may be unreachable at build time (e.g. Atlas IP access list). Fall back to static pages
  // so the build doesn't fail; ISR (revalidate above) fills in products once the DB is reachable.
  let products: { slug: string; updatedAt: Date }[] = [];
  try {
    await db();
    products = (await Product.find({ status: "ACTIVE", deletedAt: null }, "slug updatedAt").lean()) as unknown as typeof products;
  } catch (e) {
    console.error("[sitemap] could not load products, serving static pages only:", e instanceof Error ? e.message : e);
  }
  const pages = ["", "/shop", "/custom-printing", "/support", "/about", "/contact"].map((p) => ({ url: `${SITE_URL}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.8 }));
  return [...pages, ...products.map((p) => ({ url: `${SITE_URL}/products/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "weekly" as const, priority: 0.7 }))];
}
