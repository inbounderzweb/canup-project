import "server-only";

/** An order is "new" once it is paid and until a staff member opens it. Unpaid checkouts never count. */
export const NEW_ORDER = { paymentStatus: "CAPTURED" as const, seenAt: null, "legacy.source": { $exists: false } };
export const NEW_ENQUIRY = { seenAt: null };
