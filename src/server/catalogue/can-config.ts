// Shared (client + server) configuration for Canup's B2B can catalogue. No server-only imports.
// Money here is integer paise, matching the rest of the catalogue.

export const CAN_TYPES = [
  { value: "ALUMINIUM", label: "Aluminium Can" },
  { value: "TIN", label: "Tin Can" },
  { value: "METAL", label: "Metal Can" },
  { value: "BEVERAGE", label: "Beverage Can" },
  { value: "FOOD_STORAGE", label: "Food Storage Can" },
  { value: "AEROSOL", label: "Aerosol Can" },
  { value: "CUSTOM", label: "Custom Can" },
  { value: "OTHER", label: "Other" },
] as const;
export type CanType = (typeof CAN_TYPES)[number]["value"];
export const CAN_TYPE_VALUES = CAN_TYPES.map((c) => c.value) as [CanType, ...CanType[]];

export const UNITS = ["PIECE", "BOX", "CARTON", "BUNDLE"] as const;
export const UNIT_LABEL: Record<(typeof UNITS)[number], string> = { PIECE: "Piece", BOX: "Box", CARTON: "Carton", BUNDLE: "Bundle" };

export const GST_RATES = [0, 5, 12, 18, 28] as const;

/** Spec fields. `enum` fields render as selects, `number` as numeric inputs. Nothing is mandatory. */
export type SpecKey =
  | "material" | "capacity" | "heightMm" | "diameterMm" | "widthMm" | "weightGrams" | "thicknessMm"
  | "shape" | "lidType" | "finish" | "coating" | "foodGrade" | "recyclable";

export type SpecDef = { key: SpecKey; label: string; kind: "enum" | "number" | "capacity"; options?: { value: string; label: string }[]; unit?: string; hint?: string };

export const SPEC_DEFS: Record<SpecKey, SpecDef> = {
  material: { key: "material", label: "Material", kind: "enum", options: [{ value: "ALUMINIUM", label: "Aluminium" }, { value: "TINPLATE", label: "Tinplate" }, { value: "STEEL", label: "Steel" }, { value: "OTHER", label: "Other" }] },
  capacity: { key: "capacity", label: "Capacity", kind: "capacity" },
  heightMm: { key: "heightMm", label: "Height", kind: "number", unit: "mm" },
  diameterMm: { key: "diameterMm", label: "Diameter", kind: "number", unit: "mm" },
  widthMm: { key: "widthMm", label: "Width", kind: "number", unit: "mm", hint: "For square / rectangular cans" },
  weightGrams: { key: "weightGrams", label: "Weight per unit", kind: "number", unit: "g" },
  thicknessMm: { key: "thicknessMm", label: "Thickness", kind: "number", unit: "mm" },
  shape: { key: "shape", label: "Shape", kind: "enum", options: [{ value: "ROUND", label: "Round" }, { value: "SQUARE", label: "Square" }, { value: "RECTANGULAR", label: "Rectangular" }, { value: "CUSTOM", label: "Custom" }] },
  lidType: { key: "lidType", label: "Lid type", kind: "enum", options: [{ value: "EASY_OPEN", label: "Easy Open" }, { value: "PEEL_OFF", label: "Peel Off" }, { value: "SCREW_CAP", label: "Screw Cap" }, { value: "PLAIN", label: "Plain Lid" }, { value: "OTHER", label: "Other" }] },
  finish: { key: "finish", label: "Finish", kind: "enum", options: [{ value: "MATTE", label: "Matte" }, { value: "GLOSSY", label: "Glossy" }, { value: "METALLIC", label: "Metallic" }, { value: "CUSTOM", label: "Custom" }] },
  coating: { key: "coating", label: "Coating", kind: "enum", options: [{ value: "INTERNAL", label: "Internal" }, { value: "EXTERNAL", label: "External" }, { value: "BOTH", label: "Both" }, { value: "NA", label: "Not applicable" }] },
  foodGrade: { key: "foodGrade", label: "Food grade", kind: "enum", options: [{ value: "YES", label: "Yes" }, { value: "NO", label: "No" }, { value: "NA", label: "Not applicable" }] },
  recyclable: { key: "recyclable", label: "Recyclable", kind: "enum", options: [{ value: "YES", label: "Yes" }, { value: "NO", label: "No" }] },
};
export const SPEC_KEYS = Object.keys(SPEC_DEFS) as [SpecKey, ...SpecKey[]];

const CORE: SpecKey[] = ["material", "capacity", "heightMm", "diameterMm", "weightGrams", "finish", "recyclable"];
/** Which spec fields are shown for each can type. Others stay reachable via "Add specification". */
export const SPECS_BY_TYPE: Record<CanType, SpecKey[]> = {
  ALUMINIUM: [...CORE, "thicknessMm", "lidType", "coating", "foodGrade"],
  TIN: [...CORE, "thicknessMm", "shape", "widthMm", "lidType", "coating", "foodGrade"],
  METAL: [...CORE, "thicknessMm", "shape", "widthMm", "lidType", "coating"],
  BEVERAGE: [...CORE, "thicknessMm", "lidType", "coating", "foodGrade"],
  FOOD_STORAGE: [...CORE, "shape", "widthMm", "lidType", "coating", "foodGrade"],
  AEROSOL: [...CORE, "thicknessMm", "coating"],
  CUSTOM: [...CORE, "thicknessMm", "shape", "widthMm", "lidType", "coating", "foodGrade"],
  OTHER: [...CORE],
};
/** Width only matters for non-round cans. */
export function visibleSpecs(type: CanType | "", shape?: string): SpecKey[] {
  const base = type ? SPECS_BY_TYPE[type] : CORE;
  return base.filter((k) => k !== "widthMm" || (shape && shape !== "ROUND"));
}

export const PRINT_METHODS = ["OFFSET", "DIGITAL", "SCREEN", "EMBOSSING", "LABEL", "OTHER"] as const;
export const PRINT_LABEL: Record<(typeof PRINT_METHODS)[number], string> = { OFFSET: "Offset printing", DIGITAL: "Digital printing", SCREEN: "Screen printing", EMBOSSING: "Embossing / debossing", LABEL: "Shrink sleeve / label", OTHER: "Other" };
export const PACKAGING_TYPES = ["CARTON_BOX", "SHRINK_WRAP", "PALLET", "BULK_BAG", "OTHER"] as const;
export const PACKAGING_LABEL: Record<(typeof PACKAGING_TYPES)[number], string> = { CARTON_BOX: "Corrugated carton", SHRINK_WRAP: "Shrink wrapped", PALLET: "Palletised", BULK_BAG: "Bulk bag", OTHER: "Other" };

// ── Bulk price tiers ────────────────────────────────────────────────────────
export type Tier = { minQty: number; maxQty: number | null; price: number };

/** Unit price (same unit as `base`/tier prices) for an order quantity. Highest matching tier wins; below every tier = base. */
export function unitPriceForQty(qty: number, base: number, tiers: Tier[] | undefined | null): number {
  let best: Tier | null = null;
  for (const t of tiers ?? []) if (qty >= t.minQty && (t.maxQty == null || qty <= t.maxQty) && (!best || t.minQty > best.minQty)) best = t;
  return best ? best.price : base;
}

/** Returns a message per problem (empty = valid). Tiers must not overlap, must have no gaps, and prices must not rise with quantity. */
export function tierProblems(tiers: Tier[], opts: { moq?: number; basePrice?: number } = {}): { index: number; message: string }[] {
  const out: { index: number; message: string }[] = [];
  const sorted = tiers.map((t, index) => ({ ...t, index })).sort((a, b) => a.minQty - b.minQty);
  sorted.forEach((t, k) => {
    if (!(t.minQty >= 1)) out.push({ index: t.index, message: "From quantity must be at least 1" });
    if (t.maxQty != null && t.maxQty < t.minQty) out.push({ index: t.index, message: "To quantity is below From" });
    if (!(t.price > 0)) out.push({ index: t.index, message: "Price must be above zero" });
    if (t.maxQty == null && k < sorted.length - 1) out.push({ index: t.index, message: "Only the last tier can be open-ended" });
    const prev = sorted[k - 1];
    if (prev) {
      if (prev.maxQty != null && t.minQty <= prev.maxQty) out.push({ index: t.index, message: `Overlaps tier starting at ${prev.minQty}` });
      else if (prev.maxQty != null && t.minQty > prev.maxQty + 1) out.push({ index: t.index, message: `Gap: quantities ${prev.maxQty + 1}–${t.minQty - 1} have no tier` });
      if (t.price > prev.price) out.push({ index: t.index, message: "Price should not rise as quantity grows" });
    }
  });
  if (opts.basePrice && sorted[0] && sorted[0].price > opts.basePrice) out.push({ index: sorted[0].index, message: "Tier price is above the standard wholesale price" });
  if (opts.moq && sorted[0] && sorted[0].minQty > opts.moq) out.push({ index: sorted[0].index, message: `First tier starts above the MOQ (${opts.moq}); quantities in between use the standard price` });
  return out;
}

/** Quantity rules a vendor order must satisfy. */
export type QtyRules = { moq: number; max?: number | null; increment: number };
export function qtyProblem(qty: number, r: QtyRules): string | null {
  if (!Number.isInteger(qty) || qty < 1) return "Enter a valid quantity.";
  if (qty < r.moq) return `Minimum order is ${r.moq.toLocaleString("en-IN")}.`;
  if (r.max && qty > r.max) return `Maximum per order is ${r.max.toLocaleString("en-IN")}.`;
  if (r.increment > 1 && (qty - r.moq) % r.increment !== 0 && qty % r.increment !== 0) return `Order in multiples of ${r.increment.toLocaleString("en-IN")}.`;
  return null;
}

export const STOCK_STATUS = (available: number, low: number, backorder: boolean): "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK" =>
  available <= 0 ? (backorder ? "LOW_STOCK" : "OUT_OF_STOCK") : available <= low ? "LOW_STOCK" : "IN_STOCK";
