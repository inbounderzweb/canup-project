// "Type of enquiry" options of the general enquiry form (homepage #bulk-order section, src/app/actions/quote.ts).
// Pages can open the form on a type with /?type=<value>#bulk-order (e.g. Custom printing → custom).
export const ENQUIRY_TYPES = ["bulk", "general", "custom"] as const;
export type EnquiryType = (typeof ENQUIRY_TYPES)[number];
export const ENQUIRY_TYPE_LABEL: Record<EnquiryType, string> = {
  bulk: "Bulk order",
  general: "General order",
  custom: "Custom order",
};
export const enquiryHref = (type: EnquiryType) => (type === "general" ? "/#bulk-order" : `/?type=${type}#bulk-order`);
