import { z } from "zod";
import { youtubeId } from "@/lib/youtube";
import { CAN_TYPE_VALUES, GST_RATES, PACKAGING_TYPES, PRINT_METHODS, SPEC_KEYS, UNITS } from "@/server/catalogue/can-config";

const oid = z.string().regex(/^[a-f0-9]{24}$/, "Invalid id");
const dollars = z.coerce.number().min(0).max(10_000_000)
  .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, "At most 2 decimal places");
const tagList = z.array(z.string().trim().min(1).max(60)).max(30);

const qty = z.coerce.number().int().min(1).max(100_000_000);
const optNum = (max = 1_000_000) => z.coerce.number().min(0).max(max).optional();
const optInt = (max = 1_000_000) => z.coerce.number().int().min(0).max(max).optional();
const text = (n: number) => z.string().trim().max(n).default("");

export const tierInput = z.object({
  minQty: qty,
  maxQty: z.coerce.number().int().min(1).max(100_000_000).nullable().default(null),
  price: dollars, // dollars in the form, converted to cents by the service
});

/** Specification values: strings for enums, numbers for measurements, {value,unit} for capacity. Unknown keys are rejected. */
export const specsInput = z.partialRecord(z.enum(SPEC_KEYS), z.union([
  z.string().trim().max(60),
  z.coerce.number().min(0).max(10_000_000),
  z.object({ value: z.coerce.number().positive().max(10_000_000), unit: z.enum(["ml", "l"]) }),
]));

export const b2bInput = z.object({
  unit: z.enum(UNITS).default("PIECE"),
  moq: qty.default(1),
  gstRate: z.coerce.number().refine((n) => (GST_RATES as readonly number[]).includes(n), "Choose a valid GST rate").optional(),
  priceIncludesGst: z.boolean().default(true),
  sampleAvailable: z.boolean().default(false),
  customQuoteRequired: z.boolean().default(false),
  packaging: z.object({
    unitsPerBox: optInt(), boxesPerCarton: optInt(),
    cartonLengthMm: optInt(), cartonWidthMm: optInt(), cartonHeightMm: optInt(), cartonGrossWeightKg: optNum(),
    type: z.enum([...PACKAGING_TYPES, ""]).default(""), leadTimeDays: optInt(365), dispatchLocation: text(120), deliveryAvailability: text(200), customPackaging: z.boolean().default(false),
  }).default({ type: "", dispatchLocation: "", deliveryAvailability: "", customPackaging: false }),
  customization: z.object({
    printing: z.boolean().default(false), logo: z.boolean().default(false), colour: z.boolean().default(false), size: z.boolean().default(false), design: z.boolean().default(false),
    printMethod: z.enum([...PRINT_METHODS, ""]).default(""), moq: z.coerce.number().int().min(1).max(100_000_000).optional(), charges: optNum(100_000_000),
  }).default({ printing: false, logo: false, colour: false, size: false, design: false, printMethod: "" }),
  order: z.object({
    bulkEnabled: z.boolean().default(true), maxQty: z.coerce.number().int().min(1).max(100_000_000).optional(),
    increment: qty.default(1), negotiation: z.boolean().default(false), rfq: z.boolean().default(false),
    expectedDelivery: text(120), enquiryEnabled: z.boolean().default(true),
  }).default({ bulkEnabled: true, increment: 1, negotiation: false, rfq: false, expectedDelivery: "", enquiryEnabled: true }),
});

export const variantInput = z.object({
  id: oid.optional(), // existing variant
  sku: z.string().trim().min(3).max(60).regex(/^[A-Za-z0-9._-]+$/, "Letters, digits, . _ - only"),
  label: z.string().trim().min(1).max(30),
  sizeValue: z.coerce.number().positive().max(100000).optional(),
  regularPrice: dollars,
  salePrice: dollars,
  priceTiers: z.array(tierInput).max(10).default([]),
  attributes: specsInput.optional(),
  isActive: z.boolean(),
  tracked: z.boolean(),
  onHand: z.coerce.number().int().min(0).max(1_000_000),
  availability: z.enum(["IN_STOCK", "OUT_OF_STOCK"]),
  lowStockThreshold: z.coerce.number().int().min(0).max(1_000_000).default(5),
  allowBackorder: z.boolean().default(false),
});

export const productInput = z.object({
  id: oid.optional(),
  name: z.string().trim().min(2).max(200),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Lowercase letters, digits and hyphens"),
  subtitle: z.string().trim().max(200).default(""),
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]),
  // Legacy product fields (notes, gender, inspired-by): optional, and left untouched on save when omitted (the can form never sends them).
  gender: z.enum(["MEN", "WOMEN", "UNISEX", ""]).optional(),
  inspiredByName: z.string().trim().max(120).optional(),
  // B2B can catalogue
  productCode: z.string().trim().max(40).regex(/^[A-Za-z0-9._-]*$/, "Letters, digits, . _ - only").default(""),
  canType: z.enum([...CAN_TYPE_VALUES, ""]).default(""),
  brandName: z.string().trim().max(120).default(""),
  specs: specsInput.default({}),
  customFields: z.array(z.object({ label: z.string().trim().min(1, "Field name required").max(60), value: z.string().trim().max(300).default("") })).max(50).default([]),
  tags: tagList.default([]),
  applications: tagList.default([]),
  b2b: b2bInput.optional(),
  categoryIds: z.array(oid).max(10),
  description: z.string().trim().max(10_000).default(""),
  shortDescription: z.string().trim().max(500).default(""),
  videoUrl: z.string().trim().max(300).default("").refine((v) => !v || youtubeId(v) !== null, "Paste a YouTube link, e.g. https://www.youtube.com/watch?v=… or https://youtu.be/…"),
  notes: z.object({ top: tagList, middle: tagList, base: tagList }).optional(),
  seo: z.object({ title: z.string().trim().max(70).default(""), description: z.string().trim().max(200).default(""), keywords: tagList.default([]) }).default({ title: "", description: "", keywords: [] }),
  variants: z.array(variantInput).min(1, "Add at least one size").max(20),
  images: z.array(z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("media"), mediaId: oid, alt: z.string().trim().max(300).optional() }),
    z.object({ kind: z.literal("existing"), id: oid, alt: z.string().trim().max(300).optional() }),
  ]))
});
export type ProductInput = z.input<typeof productInput>;
export type ProductParsed = z.output<typeof productInput>;
export const toPaise = (r: number) => Math.round(r * 100);
