import "server-only";
import type { OrderEvent } from "./order-notify";
import { formatMoneyExact } from "@/lib/currency";
import { fmtDate } from "@/lib/format";
import { guestOrderToken } from "@/server/auth/crypto";

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const safeUrl = (u?: string) => (u && /^https?:\/\//i.test(u) ? u : undefined);

/** Customer-facing copy per status. Keyed by the existing order statuses; no new statuses are introduced. */
export const COPY: Record<OrderEvent, { subject: string; headline: string; body: string }> = {
  CONFIRMED: { subject: "Order confirmed", headline: "Thank you, your order is confirmed", body: "We've received your payment and your order is confirmed. Your invoice is attached." },
  PROCESSING: { subject: "Order is being processed", headline: "We're preparing your order", body: "Your order is being processed and will be packed shortly." },
  PACKED: { subject: "Order packed", headline: "Your order is packed", body: "Your order has been carefully packed and is ready to be sent." },
  SHIPPED: { subject: "Order shipped", headline: "Your order is on its way", body: "Your order has been shipped. You can follow it on your order page." },
  OUT_FOR_DELIVERY: { subject: "Out for delivery", headline: "Your order is out for delivery", body: "Your order will reach you today. Please keep your phone handy." },
  DELIVERED: { subject: "Order delivered", headline: "Your order has been delivered", body: "We hope your order meets your needs. Your invoice is attached for your records." },
  DELIVERY_FAILED: { subject: "Delivery unsuccessful", headline: "We couldn't deliver your order", body: "We could not complete the delivery. We'll contact you shortly to arrange another attempt." },
  CANCELLED: { subject: "Order cancelled", headline: "Your order has been cancelled", body: "Your order has been cancelled. If you have already paid, we will return your money." },
  REFUNDED: { subject: "Refund processed", headline: "Your refund has been made", body: "We have returned the money for this order. A bank transfer can take a few working days to arrive." },
  RETURN_REQUESTED: { subject: "Return request received", headline: "We received your return request", body: "Our team will review your return request and get back to you soon." },
  RETURNED: { subject: "Return received", headline: "Your return has been received", body: "We've received your returned items. Any refund due will be processed shortly." },
};

export type EmailOrder = {
  userId?: unknown;
  orderNumber: string; placedAt: Date; grandTotal: number; paymentStatus: string; paymentMethod?: string; cancelReason?: string;
  contact: { name: string }; items: { productName: string; variantLabel: string; quantity: number; freeQuantity?: number }[];
  shipments: { carrier?: string; trackingNumber?: string; trackingUrl?: string; estimatedDeliveryDate?: Date }[];
};

const label = (s: string) => s.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
const supportEmail = () => process.env.SUPPORT_EMAIL?.trim() || process.env.EMAIL_REPLY_TO?.trim();
const btn = (href: string, text: string, primary: boolean) => `<a href="${esc(href)}" style="display:inline-block;background:${primary ? "#f63119" : "#222222"};color:#ffffff;text-decoration:none;padding:13px 26px;font-size:15px;font-weight:bold;margin:4px 6px 0 0">${esc(text)}</a>`;

/** The frame every customer email shares: logo, greeting, message, extra rows, help line. */
function frame(m: { preview: string; name: string; headline: string; body: string; extra: string; about: string }) {
  const site = siteUrl(), supportMail = supportEmail(), supportPhone = process.env.SUPPORT_PHONE?.trim();
  // Mail clients don't render SVG, so the logo is a PNG served by the site; the alt text is styled for when images are off.
  const logoStyle = "font-family:Arial,Helvetica,sans-serif;font-size:26px;font-weight:bold;color:#ffffff";
  const logo = site ? `<img src="${esc(site)}/canup/brand/logo-email.png" width="153" height="36" alt="Canup" style="display:inline-block;border:0;${logoStyle}">` : `<span style="${logoStyle}">Canup</span>`;
  return `<!doctype html><html><body style="margin:0;background:#f5f5f5;font-family:Arial,Helvetica,sans-serif;color:#222222"><div style="display:none;max-height:0;overflow:hidden">${esc(m.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" style="max-width:560px;background:#fff;overflow:hidden" cellpadding="0" cellspacing="0">
<tr><td style="background:#222222;border-bottom:4px solid #f63119;padding:24px;text-align:center">${logo}</td></tr>
<tr><td style="padding:28px 26px 8px"><p style="margin:0 0 6px;color:#666666;font-size:14px">Hi ${esc(m.name)},</p><h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:bold;color:#222222">${esc(m.headline)}</h1><p style="margin:0;font-size:15px;line-height:1.55">${esc(m.body)}</p></td></tr>
${m.extra}
<tr><td style="background:#f5f5f5;padding:18px 26px;font-size:12px;color:#666666;line-height:1.6">Need help? ${supportMail ? `Email <a href="mailto:${esc(supportMail)}" style="color:#666666">${esc(supportMail)}</a>` : "Reply to this email"}${supportPhone ? ` or call ${esc(supportPhone)}` : ""}.<br>Canup · This is an automated message about your ${m.about}.</td></tr>
</table></td></tr></table></body></html>`;
}

export type AccountEmail = "SIGNUP" | "ACCOUNT_EXISTS" | "WELCOME" | "PASSWORD_RESET" | "PASSWORD_CHANGED";
export function renderAccountEmail(kind: AccountEmail, name: string, link?: string) {
  const site = siteUrl();
  const m = {
    SIGNUP: { subject: "Finish creating your Canup account", headline: "Confirm your email", body: "Use the button below to confirm your email and choose your password. The link works once and expires in 24 hours.", link: link ?? "", button: "Choose your password", foot: "If you didn't ask for a Canup account, ignore this email. Nothing will be created." },
    ACCOUNT_EXISTS: { subject: "You already have a Canup account", headline: "You already have an account", body: "Someone, hopefully you, tried to create a Canup account with this email, but one already exists. You can simply sign in.", link: `${site}/login`, button: "Sign in", foot: `Forgot your password? Choose a new one at ${site}/forgot-password` },
    WELCOME: { subject: "Welcome to Canup", headline: "Your account is ready", body: "Thank you for joining Canup. You can now sign in to track your orders, save addresses and keep a wishlist.", link: `${site}/shop`, button: "Start shopping", foot: "If you didn't create this account, please contact us." },
    PASSWORD_RESET: { subject: "Reset your Canup password", headline: "Reset your password", body: "Use the button below to choose a new password. The link works once and expires in 30 minutes.", link: link ?? "", button: "Choose a new password", foot: "If you didn't ask for this, ignore this email. Your password stays the same." },
    PASSWORD_CHANGED: { subject: "Your Canup password was changed", headline: "Your password was changed", body: "The password of your Canup account was just changed, and other devices were signed out.", link: `${site}/forgot-password`, button: "This wasn't me", foot: "If you made this change, there is nothing else to do." },
  }[kind];
  const hi = name || "there";
  const html = frame({ preview: m.headline, name: hi, headline: m.headline, body: m.body, about: "account", extra: `<tr><td style="padding:14px 26px 26px">${btn(m.link, m.button, true)}<p style="margin:18px 0 0;font-size:13px;line-height:1.55;color:#666666">${esc(m.foot)}</p></td></tr>` });
  return { subject: m.subject, html, text: [`Hi ${hi},`, "", m.body, "", `${m.button}: ${m.link}`, "", m.foot, "", "Canup"].join("\n") };
}

export function renderOrderEmail(o: EmailOrder, event: OrderEvent, note?: string) {
  const site = siteUrl();
  // Guests have no account page: their link carries the private token of this one order.
  const token = o.userId ? null : guestOrderToken(o.orderNumber);
  const link = !site ? undefined : o.userId ? `${site}/account/orders/${o.orderNumber}` : token ? `${site}/order/${o.orderNumber}?t=${token}` : undefined;
  const due = o.paymentMethod === "COD" && o.paymentStatus === "PENDING";
  const c = event === "CONFIRMED" && due ? { ...COPY.CONFIRMED, body: `Your order is confirmed. Please pay ${formatMoneyExact(o.grandTotal)} in cash when it arrives. Your invoice is attached.` } : COPY[event];
  const sh = o.shipments[0];
  const supportMail = supportEmail();
  const date = fmtDate(o.placedAt);
  const track = safeUrl(sh?.trackingUrl);
  const rows: [string, string][] = [
    ["Order ID", o.orderNumber], ["Order date", date], ["Status", label(event === "CONFIRMED" ? "CONFIRMED" : event)],
    ["Order total", formatMoneyExact(o.grandTotal)], ["Payment", due ? "Cash on delivery" : o.paymentMethod === "COD" && o.paymentStatus === "CANCELLED" ? "Nothing to pay" : label(o.paymentStatus)],
    ...(["SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "DELIVERY_FAILED"].includes(event) && sh?.carrier ? ([["Delivered by", sh.carrier], ...(sh.trackingNumber ? [["Tracking number", sh.trackingNumber]] : []), ...(sh.estimatedDeliveryDate && event === "SHIPPED" ? [["Estimated delivery", fmtDate(sh.estimatedDeliveryDate)]] : [])] as [string, string][]) : []),
    ...(event === "CANCELLED" && o.cancelReason ? ([["Reason", o.cancelReason]] as [string, string][]) : []),
  ];
  const items = o.items.slice(0, 8).map((i) => `${i.productName} (${i.variantLabel}) × ${i.quantity}${i.freeQuantity ? ` + ${i.freeQuantity} free` : ""}`);
  if (o.items.length > 8) items.push(`and ${o.items.length - 8} more`);
  const html = frame({
    preview: `${c.headline} · ${o.orderNumber}`, name: o.contact.name, headline: c.headline, body: c.body, about: "order",
    extra: `${note ? `<tr><td style="padding:4px 26px 0"><p style="margin:0;font-size:15px;line-height:1.55;background:#f5f5f5;padding:10px 12px;border-left:3px solid #f63119">${esc(note)}</p></td></tr>` : ""}
<tr><td style="padding:14px 26px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;border-top:1px solid #e4e4e4">${rows.map(([k, v]) => `<tr><td style="padding:9px 0;color:#666666;border-bottom:1px solid #e4e4e4">${esc(k)}</td><td align="right" style="padding:9px 0;border-bottom:1px solid #e4e4e4">${esc(v)}</td></tr>`).join("")}</table></td></tr>
<tr><td style="padding:0 26px 14px"><p style="margin:0 0 6px;font-size:13px;color:#666666">Items</p>${items.map((i) => `<p style="margin:0 0 4px;font-size:14px">${esc(i)}</p>`).join("")}</td></tr>
<tr><td style="padding:6px 26px 26px">${track ? btn(track, "Track shipment", true) : ""}${link ? btn(link, "View order details", !track) : ""}</td></tr>`,
  });
  const text = [`Hi ${o.contact.name},`, c.headline + ".", c.body, ...(note ? [note] : []), "", ...rows.map(([k, v]) => `${k}: ${v}`), "", ...items, ...(track ? ["", `Track: ${track}`] : []), ...(link ? ["", `View order: ${link}`] : []), "", `Canup${supportMail ? ` · ${supportMail}` : ""}`].join("\n");
  return { subject: `${c.subject} · ${o.orderNumber}`, html, text };
}
