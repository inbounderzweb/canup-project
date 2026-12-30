import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { LOGO_MARK, LOGO_SIZE, LOGO_WORD } from "../../lib/logo-paths";
import { getOrder, getOrderByToken, getOrderTrusted } from "./orders";
import { formatMoneyExact } from "@/lib/currency";
import { fmtDate } from "@/lib/format";

// Brand colours: Ruby Red, Thunder, White
const RED = rgb(246 / 255, 49 / 255, 25 / 255), THUNDER = rgb(34 / 255, 34 / 255, 34 / 255), GREY = rgb(0.4, 0.4, 0.4), WHITE = rgb(1, 1, 1);
// The built-in PDF font covers Western European letters. Other accented letters lose the accent; anything else becomes "?".
const clean = (s: string) => [...s.replace(/[\u2018\u2019]/g, "'").replace(/[\u2013\u2014]/g, "-")].map((c) => (/[\x20-\x7E\xA1-\xFF]/.test(c) ? c : c.normalize("NFD").replace(/[^\x20-\x7E]/g, "") || "?")).join("");

/** Invoice for a paid order, or a cash on delivery order that is still to be paid. Tax lines appear only if tax was actually charged (no invented tax breakdown). */
export const buildInvoice = async (userId: string, orderNumber: string) => renderInvoice(await getOrder(userId, orderNumber));
/** For emails sent by the server after payment/status changes. */
export const buildInvoiceForNotification = async (orderNumber: string) => renderInvoice(await getOrderTrusted(orderNumber));
export const buildGuestInvoice = async (orderNumber: string, token: string) => renderInvoice(await getOrderByToken(orderNumber, token));

async function renderInvoice(o: Awaited<ReturnType<typeof getOrder>>): Promise<Uint8Array | null> {
  if (!o || o.status === "PENDING" || !(o.payment.due || ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"].includes(o.payment.status))) return null;
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Invoice ${o.orderNumber}`); pdf.setProducer("Canup");
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page = pdf.addPage([595, 842]); let y = 800;
  const text = (t: string, x: number, size = 10, f = font, color = THUNDER) => page.drawText(clean(t), { x, y, size, font: f, color });
  const right = (t: string, xr: number, size = 10, f = font, color = THUNDER) => page.drawText(clean(t), { x: xr - f.widthOfTextAtSize(clean(t), size), y, size, font: f, color });
  page.drawRectangle({ x: 0, y: 836, width: 595, height: 6, color: RED });
  const logo = { x: 40, y: 814, scale: 28 / LOGO_SIZE.h };
  page.drawSvgPath(LOGO_MARK, { ...logo, color: RED }); page.drawSvgPath(LOGO_WORD, { ...logo, color: THUNDER });
  y -= 32; text(o.payment.due ? "INVOICE" : "INVOICE / RECEIPT", 40, 9, font, GREY); right(`Invoice for ${o.orderNumber}`, 555, 11, bold);
  y -= 14; right(`Date: ${fmtDate(o.placedAt)}`, 555);
  y -= 30; text("Billed / shipped to", 40, 9, bold, RED); right("Payment", 555, 9, bold, RED); y -= 14;
  const addr = [o.address.name, ...o.address.lines, o.address.phone];
  const pay = [`Status: ${o.payment.due ? "to be paid on delivery" : o.payment.status.replace(/_/g, " ").toLowerCase()}`, o.payment.method ? `Method: ${o.payment.method === "cod" ? "Cash on delivery" : o.payment.method}${o.payment.methodDetail ? ` (${o.payment.methodDetail})` : ""}` : "", o.payment.transactionId ? `Txn: ${o.payment.transactionId}` : ""].filter(Boolean);
  for (let i = 0; i < Math.max(addr.length, pay.length); i++) { if (addr[i]) text(addr[i], 40); if (pay[i]) right(pay[i], 555); y -= 13; }
  y -= 12; page.drawRectangle({ x: 40, y: y - 6, width: 515, height: 20, color: THUNDER });
  text("Item", 46, 9, bold, WHITE); right("Qty", 350, 9, bold, WHITE); right("Price", 450, 9, bold, WHITE); right("Amount", 550, 9, bold, WHITE); y -= 22;
  for (const i of o.items) {
    if (y < 120) { page = pdf.addPage([595, 842]); y = 800; }
    text(`${i.name} (${i.variant})`.slice(0, 62), 46); right(String(i.qty + (i.free ? 0 : 0)), 350); right(formatMoneyExact(i.unit), 450); right(formatMoneyExact(i.total), 550); y -= 14;
    if (i.free) { text(`  + ${i.free} free`, 46, 8); y -= 12; }
  }
  if (y < 180) { page = pdf.addPage([595, 842]); y = 800; } // keep the totals block together, clear of the page edge
  y -= 8; page.drawLine({ start: { x: 330, y }, end: { x: 555, y }, thickness: 0.5, color: rgb(0.79, 0.79, 0.79) }); y -= 16;
  const row = (l: string, v: string, b = false) => { text(l, 360, 10, b ? bold : font); right(v, 555, 10, b ? bold : font); y -= 15; };
  row("Subtotal", formatMoneyExact(o.subtotal));
  if (o.discount) row(`Discount${o.coupon ? ` (${o.coupon})` : ""}`, `- ${formatMoneyExact(o.discount)}`);
  row(`Shipping (${o.shippingMethod})`, o.shipping ? formatMoneyExact(o.shipping) : "Free");
  if (o.packing) row("Packing", formatMoneyExact(o.packing));
  if (o.tax) row("Tax", formatMoneyExact(o.tax));
  page.drawLine({ start: { x: 360, y: y + 9 }, end: { x: 555, y: y + 9 }, thickness: 1.5, color: RED }); y -= 6;
  row(o.payment.due ? "Total to pay" : "Total paid", formatMoneyExact(o.total), true);
  y -= 24; text("Prices are inclusive of applicable taxes. This is a computer-generated document.", 40, 8, font, GREY);
  return pdf.save();
}
