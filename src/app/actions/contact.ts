"use server";

import { z } from "zod";
import { DEFAULT_COUNTRY } from "@/lib/countries";
import { emailError, checkPhone } from "@/lib/validate";
import { rateLimit } from "@/server/auth/rate-limit";
import { clientMeta } from "@/server/auth/request";
import { db } from "@/server/db";
import { Enquiry } from "@/server/models";

// Contact page messages. Saved to the database and read in Admin → Enquiries, like the homepage enquiry form. No email
// is sent, so a mail outage can never lose one.

export type ContactResult = { ok: true } | { ok: false; error: string };

const oneLine = (max: number) => z.string().trim().max(max).transform((s) => s.replace(/[\r\n\t]+/g, " "));
const input = z.object({
  first: oneLine(60).pipe(z.string().min(1, "Enter your first name.")),
  last: oneLine(60).optional().default(""),
  email: z.string().trim().superRefine((v, ctx) => { const e = emailError(v); if (e) ctx.addIssue({ code: "custom", message: e }); }),
  // optional, any country; without a country code it is read as a DEFAULT_COUNTRY number
  phone: z.string().trim().max(24).optional().default("").transform((v, ctx) => {
    if (!v) return undefined;
    const r = checkPhone(v, DEFAULT_COUNTRY);
    if (r.ok) return r.phone;
    ctx.addIssue({ code: "custom", message: "Enter a valid phone number with country code, e.g. +61 412 345 678." });
    return undefined;
  }),
  comment: z.string().trim().min(5, "Please write a short message.").max(3000, "Message is too long (3000 characters max)."),
  website: z.string().optional(), // honeypot: hidden from people, bots fill it in
});

export async function sendContactMessage(raw: unknown): Promise<ContactResult> {
  const p = input.safeParse(raw);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Please check the form and try again." };
  const v = p.data;
  if (v.website) return { ok: true }; // quietly drop bot submissions
  try {
    const { ip } = await clientMeta();
    if (!(await rateLimit(`contact:${ip}`, 5, 3600))) return { ok: false, error: "You've sent several messages already. Please try again later." };
    await db();
    await Enquiry.create({ type: "message", name: `${v.first} ${v.last}`.trim(), email: v.email, phone: v.phone, message: v.comment });
    return { ok: true };
  } catch (e) {
    console.error("contact save", e instanceof Error ? e.message : e);
    return { ok: false, error: "We couldn't send your message right now. Please try again in a few minutes." };
  }
}
