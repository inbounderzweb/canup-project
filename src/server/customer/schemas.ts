import { z } from "zod";
import { DEFAULT_COUNTRY, isCountry, postalError, stateRequired } from "@/lib/countries";
import { checkPhone } from "@/lib/validate";

const PHONE_HELP = "Enter a valid number with country code, e.g. +61 412 345 678";
/** Required phone number from any country, stored as +<country><number>. The forms always send the country code. */
export const phoneE164 = z.string().trim().max(32).transform((s, ctx) => {
  const r = checkPhone(s, DEFAULT_COUNTRY);
  if (!r.ok) { ctx.addIssue({ code: "custom", message: s ? PHONE_HELP : r.error }); return ""; }
  return r.phone.replace(/[^+\d]/g, "");
});
/** Contact number from any country, stored as +<country><number>. Without a country code it is read as Australian. */
const contactPhone = z.string().trim().max(24).transform((s, ctx) => {
  if (!s) return undefined;
  const r = checkPhone(s, DEFAULT_COUNTRY);
  if (r.ok) return r.phone.replace(/[^+\d]/g, "");
  ctx.addIssue({ code: "custom", message: PHONE_HELP });
  return undefined;
});

export const profileInput = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(80),
  mobile: contactPhone.optional(),
  alternativePhone: contactPhone.optional(),
  dateOfBirth: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date")]).optional()
    .refine((v) => { if (!v) return true; const d = new Date(`${v}T00:00:00Z`); const age = (Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000); return !Number.isNaN(d.getTime()) && age >= 13 && age <= 120; }, "Enter a valid date of birth (13+ years)"),
  gender: z.enum(["MALE", "FEMALE", "OTHER", "PREFER_NOT_TO_SAY", ""]).optional(),
}).strict(); // .strict(): an `email` (or any other) field is rejected, so email can never be edited from the profile

export const addressInput = z.object({
  id: z.string().regex(/^[a-f0-9]{24}$/).optional(),
  type: z.enum(["HOME", "WORK", "OTHER"]),
  fullName: z.string().trim().min(2, "Enter the recipient's name").max(80),
  phone: phoneE164,
  line1: z.string().trim().min(3, "Enter the address").max(150),
  line2: z.string().trim().max(150).default(""),
  landmark: z.string().trim().max(100).default(""),
  city: z.string().trim().min(2, "Enter the city").max(80),
  state: z.string().trim().max(80).default(""),
  country: z.string().trim().toUpperCase().refine(isCountry, "Select the country"),
  postalCode: z.string().trim().toUpperCase().max(12).default(""),
  makeDefault: z.boolean().default(false),
}).superRefine((a, ctx) => {
  if (!isCountry(a.country)) return;
  const postal = postalError(a.country, a.postalCode);
  if (postal) ctx.addIssue({ code: "custom", path: ["postalCode"], message: postal });
  if (stateRequired(a.country) && a.state.length < 2) ctx.addIssue({ code: "custom", path: ["state"], message: "Enter the state, province or region" });
});
export type AddressInput = z.input<typeof addressInput>;

export const objectId = z.string().regex(/^[a-f0-9]{24}$/, "Invalid id");
export const fieldErrors = (e: z.ZodError) => { const f: Record<string, string> = {}; for (const i of e.issues) f[i.path.join(".")] ??= i.message; return f; };
