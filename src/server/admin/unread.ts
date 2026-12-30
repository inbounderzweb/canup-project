import "server-only";
import { COD_DUE } from "@/server/commerce/sales";

/** An order is "new" once it is paid (or placed as cash on delivery) and until a staff member opens it. Unpaid checkouts never count. */
export const NEW_ORDER = { status: { $nin: ["PENDING" as const, "CANCELLED" as const] }, $or: [{ paymentStatus: "CAPTURED" as const }, COD_DUE], seenAt: null };
export const NEW_ENQUIRY = { seenAt: null };
