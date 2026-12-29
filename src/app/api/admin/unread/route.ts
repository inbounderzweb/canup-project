import { peekAdmin } from "@/server/auth/session";
import { db } from "@/server/db";
import { Enquiry, Order } from "@/server/models";
import { NEW_ENQUIRY, NEW_ORDER } from "@/server/admin/unread";

export const runtime = "nodejs";

/** Counts for the admin sidebar badges, keyed by nav href. Only what the signed-in role may open is counted. */
export async function GET() {
  const admin = await peekAdmin();
  if (!admin) return new Response("Unauthorized", { status: 401 });
  await db();
  const [orders, enquiries] = await Promise.all([
    admin.permissions.has("orders.read") ? Order.countDocuments(NEW_ORDER) : 0,
    admin.permissions.has("customers.read") ? Enquiry.countDocuments(NEW_ENQUIRY) : 0,
  ]);
  return Response.json({ "/admin/orders": orders, "/admin/enquiries": enquiries }, { headers: { "Cache-Control": "no-store" } });
}
