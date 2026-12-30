import { Schema, type InferSchemaType } from "mongoose";
import { ENQUIRY_TYPES } from "@/lib/enquiry";
import { defineModel } from "./_shared";

// ── Website enquiries: the homepage form, and messages from the Contact page (type "message"). Read in Admin → Enquiries. ──
const enquirySchema = new Schema(
  {
    type: { type: String, enum: [...ENQUIRY_TYPES, "message"], required: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: String, // optional on the Contact page; international format, e.g. "+91 81398 86663"
    company: String,
    abn: String, // Australian Business Number, formatted "51 824 753 556"
    city: String,
    product: String, // product name at the time of the enquiry
    quantity: Number,
    message: { type: String, required: true },
    seenAt: Date, // first time a staff member opened it; unset = new (sidebar badge)
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
enquirySchema.index({ createdAt: -1 });
export type EnquiryDoc = InferSchemaType<typeof enquirySchema>;
export const Enquiry = defineModel("Enquiry", enquirySchema, "enquiries");
