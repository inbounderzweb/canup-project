import { requireAdmin } from "@/server/auth/guard";
import { handle } from "@/server/auth/http";
import { db } from "@/server/db";
import { Order } from "@/server/models";
import { parseSalesFilters, salesMatch } from "@/server/admin/sales-report";
import { toDecimal } from "@/lib/currency";
import { STORE_TZ, STORE_TZ_LABEL } from "@/lib/time";
import { countryName } from "@/lib/countries";

export const runtime = "nodejs";
const MAX_ROWS = 20_000;
/** Spreadsheet formula injection guard: a cell starting with = + - @ is read as a formula by Excel/Sheets. */
const cell = (v: unknown) => { let s = v == null ? "" : String(v); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export function GET(req: Request) {
  return handle(async () => {
    await requireAdmin("orders.read");
    const sp = Object.fromEntries(new URL(req.url).searchParams);
    const f = parseSalesFilters(sp);
    const match = await salesMatch(f);
    await db();
    type O = { orderNumber: string; placedAt: Date; status: string; paymentStatus: string; contact: { name: string; phone: string; email?: string }; shippingAddress?: { city?: string; state?: string; postalCode?: string; country?: string }; items: { quantity: number; freeQuantity: number }[]; subtotal: number; discountTotal: number; shippingTotal: number; packingTotal: number; taxTotal: number; grandTotal: number; couponCode?: string; userId?: unknown };
    const rows = (await Order.find(match, "orderNumber placedAt status paymentStatus contact shippingAddress items subtotal discountTotal shippingTotal packingTotal taxTotal grandTotal couponCode userId").sort({ placedAt: -1 }).limit(MAX_ROWS).lean()) as unknown as O[];
    const head = ["Order", `Placed (${STORE_TZ_LABEL})`, "Status", "Payment", "Customer", "Phone", "Email", "City", "State / region", "Postal code", "Country", "Units", "Subtotal", "Discount", "Shipping", "Packing", "Tax", "Total", "Coupon", "Customer type"];
    const lines = [head.join(",")];
    for (const o of rows) {
      lines.push([o.orderNumber, new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "short", timeZone: STORE_TZ }).format(o.placedAt), o.status, o.paymentStatus, o.contact.name, o.contact.phone, o.contact.email, o.shippingAddress?.city, o.shippingAddress?.state, o.shippingAddress?.postalCode, countryName(o.shippingAddress?.country),
        o.items.reduce((n, i) => n + i.quantity + i.freeQuantity, 0), toDecimal(o.subtotal), toDecimal(o.discountTotal), toDecimal(o.shippingTotal), toDecimal(o.packingTotal), toDecimal(o.taxTotal), toDecimal(o.grandTotal), o.couponCode, o.userId ? "registered" : "guest"].map(cell).join(","));
    }
    return new Response(lines.join("\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="sales-report-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
  });
}
