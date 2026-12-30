// Shared (client + server) shapes for the admin product form. No server-only imports: the form is a client component.
import type { CanType, SpecKey } from "@/server/catalogue/can-config";

export type SpecValue = string | number | { value: number; unit: "ml" | "l" };
export type TierForm = { minQty: number; maxQty: number | null; price: number };
export type VariantForm = {
  id?: string; sku: string; label: string; sizeValue?: number; regularPrice: number; salePrice: number; priceTiers: TierForm[]; attributes: Partial<Record<SpecKey, SpecValue>>;
  isActive: boolean; tracked: boolean; onHand: number; availability: "IN_STOCK" | "OUT_OF_STOCK"; reserved: number; lowStockThreshold: number; allowBackorder: boolean;
};
export type B2BForm = {
  unit: "PIECE" | "BOX" | "CARTON" | "BUNDLE"; moq: number; taxRate?: number; priceIncludesTax: boolean; sampleAvailable: boolean; customQuoteRequired: boolean;
  packaging: { unitsPerBox?: number; boxesPerCarton?: number; cartonLengthMm?: number; cartonWidthMm?: number; cartonHeightMm?: number; cartonGrossWeightKg?: number; type: string; leadTimeDays?: number; dispatchLocation: string; deliveryAvailability: string; customPackaging: boolean };
  customization: { printing: boolean; logo: boolean; colour: boolean; size: boolean; design: boolean; printMethod: string; moq?: number; charges?: number };
  order: { bulkEnabled: boolean; maxQty?: number; increment: number; negotiation: boolean; rfq: boolean; expectedDelivery: string; enquiryEnabled: boolean };
};
export type ProductFormData = {
  id?: string; name: string; slug: string; subtitle: string; status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  productCode: string; canType: CanType | ""; brandName: string; categoryIds: string[]; description: string; shortDescription: string; videoUrl: string;
  specs: Partial<Record<SpecKey, SpecValue>>; customFields: { label: string; value: string }[]; tags: string[]; applications: string[]; b2b: B2BForm;
  seo: { title: string; description: string; keywords: string[] };
  variants: VariantForm[];
  images: { id: string; url: string; alt: string; width: number; height: number }[];
  reviewIssues: string[];
  /** True for products created before the can catalogue (no can type yet): shown with a notice, saved without touching their old fields. */
  unconverted: boolean;
};

export const blankB2B = (): B2BForm => ({
  unit: "PIECE", moq: 1, priceIncludesTax: true, sampleAvailable: false, customQuoteRequired: false,
  packaging: { type: "", dispatchLocation: "", deliveryAvailability: "", customPackaging: false },
  customization: { printing: false, logo: false, colour: false, size: false, design: false, printMethod: "" },
  order: { bulkEnabled: true, increment: 1, negotiation: false, rfq: false, expectedDelivery: "", enquiryEnabled: true },
});
export const blankVariant = (): VariantForm => ({ sku: "", label: "", regularPrice: 0, salePrice: 0, priceTiers: [], attributes: {}, isActive: true, tracked: true, onHand: 0, availability: "IN_STOCK", reserved: 0, lowStockThreshold: 50, allowBackorder: false });
