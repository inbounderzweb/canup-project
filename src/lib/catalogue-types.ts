// Plain, serialisable catalogue shapes shared by Server and Client Components. Money is integer minor units (cents; see src/lib/currency.ts).

export type ImageDTO = { url: string; width: number; height: number; alt: string };

export type VariantDTO = {
  id: string;
  sku: string;
  label: string; // "30 ml"
  sizeValue: number | null;
  regularPrice: number;
  salePrice: number;
  inStock: boolean;
  image: ImageDTO | null;
};

export type ProductCardDTO = {
  id: string;
  slug: string;
  name: string;
  categoryName: string | null;
  image: ImageDTO | null;
  variant: VariantDTO | null; // first sellable variant (legacy cards show the first size)
  inStock: boolean;
};

/** Shop grid card: adds what only the shop shows. */
export type ShopCardDTO = ProductCardDTO & {
  bestSeller: boolean; // in the "best-sellers" collection
  rating: { average: number; count: number } | null; // approved customer reviews; null while there are none
};
export type ShopFacets = {
  inStock: number; outOfStock: number;
  types: { value: string; label: string; count: number }[];
  tags: { value: string; label: string; count: number }[];
};

export type ProductDetailDTO = ProductCardDTO & {
  description: string | null;
  subtitle: string | null;
  categorySlug: string | null;
  inspiredByName: string | null;
  notes: { top: string[]; middle: string[]; base: string[] };
  images: ImageDTO[]; // main + gallery (variant photos are reached through the variant)
  variants: VariantDTO[];
  seoTitle: string | null;
  seoDescription: string | null;
  /** YouTube video id for the "see it in action" block (video + QR code), or null. */
  videoId: string | null;
};

export type CategoryDTO = { id: string; slug: string; name: string };

export const discountPercent = (regular: number, sale: number) =>
  regular > 0 && sale < regular ? Math.round(((regular - sale) / regular) * 100) : 0;

/** Homepage catalogue card: the regular card plus the B2B fields the admin manages (all optional). */
export type HomeProductDTO = ProductCardDTO & {
  canTypeLabel: string | null;
  sizeLabel: string | null; // capacity spec, else the first variant label
  moq: number | null;
  unitLabel: string | null;
  quoteOnly: boolean; // admin ticked "custom quote required"
};
