"use server";

import { z } from "zod";
import { isValidObjectId } from "mongoose";
import { rateLimit } from "@/server/auth/rate-limit";
import { clientMeta } from "@/server/auth/request";
import { db } from "@/server/db";
import { Product } from "@/server/models";
import { EmailError, sendEmail, validEmail } from "@/server/notify/email";
import { esc } from "@/server/notify/email-template";
import { PACKAGING_LABEL, PACKAGING_TYPES } from "@/server/catalogue/can-config";

// Bulk quotation requests from the homepage. Same delivery path as the contact form (store inbox email),
// so the team handles them where they already handle enquiries; no new data store.

export type QuoteResult = { ok: true } | { ok: false; error: string; field?: string };

const oneLine = (max: number) => z.string().trim().max(max).transform((s) => s.replace(/[\r\n\t]+/g, " "));
const input = z.object({
  productId: z.string().trim().max(40).optional().default(""),
  quantity: z.coerce.number({ message: "Enter the quantity you need." }).int("Enter a whole number.").min(1, "Enter the quantity you need.").max(10_000_000, "That quantity is too large; tell us in the message instead."),
  packaging: z.union([z.literal(""), z.enum(PACKAGING_TYPES)]).optional().default(""),
  company: oneLine(120).pipe(z.string().min(2, "Enter your company name.")),
  name: oneLine(80).pipe(z.string().min(1, "Enter your name.")),
  email: z.string().trim().max(254).refine(validEmail, "Enter a valid email address."),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Enter a 10-digit Indian mobile number."),
  city: oneLine(80).optional().default(""),
  gstin: z.union([z.literal(""), z.string().trim().toUpperCase().regex(/^[0-9A-Z]{15}$/, "GSTIN has 15 letters and digits.")]).optional().default(""),
  message: z.string().trim().max(3000, "Message is too long (3000 characters max).").optional().default(""),
  website: z.string().optional(), // honeypot
});

const FIELD_ORDER = ["quantity", "company", "name", "email", "phone", "gstin", "message"] as const;

/** The store inbox (same resolution as the contact form). */
const inbox = () => [process.env.CONTACT_EMAIL, process.env.EMAIL_ADMIN_TO, process.env.SUPPORT_EMAIL].map((s) => s?.trim()).find((s) => validEmail(s));

export async function requestBulkQuote(raw: unknown): Promise<QuoteResult> {
  const p = input.safeParse(raw);
  if (!p.success) {
    const issue = [...p.error.issues].sort((a, b) => FIELD_ORDER.indexOf(a.path[0] as never) - FIELD_ORDER.indexOf(b.path[0] as never))[0];
    return { ok: false, error: issue?.message ?? "Please check the form and try again.", field: issue?.path[0] as string | undefined };
  }
  const v = p.data;
  if (v.website) return { ok: true }; // quietly drop bot submissions

  try {
    const { ip } = await clientMeta();
    if (!(await rateLimit(`quote:${ip}`, 5, 3600))) return { ok: false, error: "You've sent several requests already. Please try again later or reach us on WhatsApp." };
  } catch (e) {
    console.error("quote rate limit", e instanceof Error ? e.message : e);
    return { ok: false, error: "Something went wrong. Please try again." };
  }

  // Resolve the product on the server so the email names what the catalogue actually holds.
  let product = "Not specified";
  if (v.productId && isValidObjectId(v.productId)) {
    await db();
    const doc = (await Product.findOne({ _id: v.productId, status: "ACTIVE", deletedAt: null }, "name productCode").lean()) as unknown as { name: string; productCode?: string } | null;
    if (doc) product = doc.productCode ? `${doc.name} (${doc.productCode})` : doc.name;
  }

  const to = inbox();
  if (!to) {
    console.error("quote: no inbox configured (CONTACT_EMAIL / EMAIL_ADMIN_TO / SUPPORT_EMAIL)");
    return { ok: false, error: "We couldn't send your request right now. Please contact us on WhatsApp." };
  }

  const rows: [string, string][] = [
    ["Product", product],
    ["Quantity", v.quantity.toLocaleString("en-US")],
    ["Packaging", v.packaging ? PACKAGING_LABEL[v.packaging] : "Not specified"],
    ["Company", v.company],
    ["Contact", v.name],
    ["Email", v.email],
    ["Phone", `+91 ${v.phone}`],
    ["City", v.city || "Not given"],
    ["GSTIN", v.gstin || "Not given"],
  ];
  const text = `${rows.map(([k, val]) => `${k}: ${val}`).join("\n")}\n\nMessage:\n${v.message || "(none)"}\n\nReply to this email to answer ${v.name} directly.`;
  const row = ([k, val]: [string, string]) => `<tr><td style="padding:4px 12px 4px 0;color:#6b7079">${k}</td><td style="padding:4px 0">${esc(val)}</td></tr>`;
  const html = `<div style="font-family:Arial,sans-serif;color:#121212;font-size:14px;line-height:1.5"><h2 style="font-weight:normal">New bulk quotation request</h2><table>${rows.map(row).join("")}</table>${v.message ? `<p style="margin-top:16px;white-space:pre-wrap;border-left:3px solid #e5e2dc;padding-left:12px">${esc(v.message)}</p>` : ""}<p style="color:#6b7079;font-size:12px">Reply to this email to answer ${esc(v.name)} directly.</p></div>`;

  try {
    await sendEmail({ to, replyTo: v.email, subject: `Canup Bulk Quote: ${v.company} · ${v.quantity.toLocaleString("en-US")} × ${product}`, html, text });
    return { ok: true };
  } catch (e) {
    console.error("quote email", e instanceof EmailError ? e.message : e);
    return { ok: false, error: "We couldn't send your request right now. Please try WhatsApp or the contact page." };
  }
}
