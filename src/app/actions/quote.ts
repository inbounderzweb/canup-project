"use server";

import { z } from "zod";
import { isValidObjectId } from "mongoose";
import { rateLimit } from "@/server/auth/rate-limit";
import { clientMeta } from "@/server/auth/request";
import { db } from "@/server/db";
import { Enquiry, Product } from "@/server/models";
import { isSupportedCountry, type CountryCode } from "libphonenumber-js/max";
import { abnError, checkPhone, emailError, formatAbn } from "@/lib/validate";
import { ENQUIRY_TYPES } from "@/lib/enquiry";

// General enquiries from the homepage form. They are saved to the database and read in Admin → Enquiries. No email
// is sent, so a mail outage can never lose one.

export type QuoteResult = { ok: true } | { ok: false; error: string; field?: string };

const oneLine = (max: number) => z.string().trim().max(max).transform((s) => s.replace(/[\r\n\t]+/g, " "));
const qtyNumber = z.coerce.number({ message: "Enter a number." }).int("Enter a whole number.").min(1, "Enter a quantity of 1 or more.").max(10_000_000, "That quantity is too large; tell us in the message instead.");
const common = {
  productId: z.string().trim().max(40).optional().default(""),
  name: oneLine(80).pipe(z.string().min(1, "Enter your name.")),
  email: z.string().trim().superRefine((v, ctx) => { const e = emailError(v); if (e) ctx.addIssue({ code: "custom", message: e }); }),
  phoneCountry: z.string().refine((c) => isSupportedCountry(c), "Choose a country code.").catch("AU"),
  phone: z.string().trim().max(24),
  city: oneLine(80).optional().default(""),
  website: z.string().optional(), // honeypot
};
const input = z.object({
  ...common,
  type: z.enum(ENQUIRY_TYPES).catch("general"),
  quantity: z.union([z.literal(""), qtyNumber]).optional().default(""), // optional: empty means "not given"
  company: oneLine(120).optional().default(""),
  abn: z.string().trim().max(20).superRefine((v, ctx) => { const e = abnError(v); if (e) ctx.addIssue({ code: "custom", message: e }); }).optional().default(""),
  message: z.string().trim().min(5, "Tell us how we can help.").max(3000, "Message is too long (3000 characters max)."),
});

const FIELD_ORDER = ["name", "email", "phone", "abn", "quantity", "message"] as const;

export async function requestBulkQuote(raw: unknown): Promise<QuoteResult> {
  const p = input.safeParse(raw);
  if (!p.success) {
    const issue = [...p.error.issues].sort((a, b) => FIELD_ORDER.indexOf(a.path[0] as never) - FIELD_ORDER.indexOf(b.path[0] as never))[0];
    return { ok: false, error: issue?.message ?? "Please check the form and try again.", field: issue?.path[0] as string | undefined };
  }
  const v = p.data;
  if (v.website) return { ok: true }; // quietly drop bot submissions
  const tel = checkPhone(v.phone, v.phoneCountry as CountryCode);
  if (!tel.ok) return { ok: false, error: tel.error, field: "phone" };

  try {
    const { ip } = await clientMeta();
    if (!(await rateLimit(`quote:${ip}`, 5, 3600))) return { ok: false, error: "You've sent several requests already. Please try again later or reach us on WhatsApp." };
  } catch (e) {
    console.error("quote rate limit", e instanceof Error ? e.message : e);
    return { ok: false, error: "Something went wrong. Please try again." };
  }

  try {
    await db();
    // Resolve the product on the server so the record names what the catalogue actually holds.
    let product: string | undefined;
    if (v.productId && isValidObjectId(v.productId)) {
      const doc = (await Product.findOne({ _id: v.productId, status: "ACTIVE", deletedAt: null }, "name productCode").lean()) as unknown as { name: string; productCode?: string } | null;
      if (doc) product = doc.productCode ? `${doc.name} (${doc.productCode})` : doc.name;
    }
    await Enquiry.create({
      type: v.type, name: v.name, email: v.email, phone: tel.phone, message: v.message, product,
      company: v.company || undefined, abn: v.abn ? formatAbn(v.abn) : undefined, city: v.city || undefined, quantity: v.quantity === "" ? undefined : v.quantity,
    });
    return { ok: true };
  } catch (e) {
    console.error("enquiry save", e instanceof Error ? e.message : e);
    return { ok: false, error: "We couldn't send your enquiry right now. Please try WhatsApp." };
  }
}
