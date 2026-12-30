import "server-only";
import type { PipelineStage } from "mongoose";
import { CURRENCY } from "@/lib/currency";
import { db } from "@/server/db";
import { Order } from "@/server/models";
import { COUNTED_SALE } from "@/server/commerce/sales";
import { escapeRe } from "@/server/admin/products";
import { DATE_LOCALE, storeDay } from "@/lib/time";

const DAY = 86_400_000;

/** Buyer groups, from a customer's whole order history. Every buyer is in exactly one. */
export const SEGMENTS = {
  loyal: { label: "Loyal", hint: "5 or more orders, the last within 90 days", tone: "ok" },
  repeat: { label: "Repeat", hint: "2 to 4 orders, the last within 90 days", tone: "ok" },
  new: { label: "New", hint: "First order within 30 days", tone: "neutral" },
  once: { label: "Bought once", hint: "One order, more than 30 days ago", tone: "neutral" },
  away: { label: "Slipping away", hint: "Ordered 2 or more times, but not in 90 days", tone: "warn" },
} as const;
export type Segment = keyof typeof SEGMENTS;

export const INSIGHT_SORTS = { units: "units", spent: "spent", orders: "orders", last: "lastAt", name: "name" } as const;
export type Buyer = { _id: string; userId: string | null; name: string; phone: string; email: string | null; units: number; spent: number; orders: number; lifeOrders: number; firstAt: Date; lastAt: Date; segment: Segment };
export type Overview = {
  rows: (Buyer & { favourite: string | null })[]; total: number; top: Buyer[];
  kpi: { buyers: number; units: number; spent: number; orders: number; repeat: number; top10Units: number };
  segments: Record<Segment, number>;
};

/** Sales in the store's currency only: adding up amounts in different currencies would make the ranking meaningless. */
const SALES = { ...COUNTED_SALE, currency: CURRENCY };
const orderUnits = { $add: [{ $sum: "$items.quantity" }, { $sum: "$items.freeQuantity" }] };

/**
 * Adds `buyer`: one id per person. Signed-in orders use the account; a guest order whose mobile number belongs to a
 * customer account counts for that account; other guests are grouped by mobile number.
 */
const identify: PipelineStage[] = [
  { $lookup: { from: "users", localField: "contact.phone", foreignField: "mobile", pipeline: [{ $match: { "roleKeys.0": { $exists: false } } }, { $project: { _id: 1 } }], as: "account" } },
  { $set: { account: { $ifNull: ["$userId", { $first: "$account._id" }] } } },
  { $set: { buyer: { $ifNull: [{ $toString: "$account" }, "$contact.phone"] } } },
];

export async function buyerOverview(f: { since: Date | null; q: string; segment: Segment | null; sort: Record<string, 1 | -1>; skip: number; limit: number }): Promise<Overview> {
  await db();
  const now = new Date();
  const ago = (days: number) => new Date(now.getTime() - days * DAY);
  const inPeriod = f.since ? { $gte: ["$placedAt", f.since] } : true;
  const re = f.q ? new RegExp(escapeRe(f.q), "i") : null;
  const sum = (v: unknown) => ({ $sum: { $cond: [inPeriod, v, 0] } });
  const people: PipelineStage[] = [
    { $match: SALES },
    { $project: { userId: 1, contact: 1, placedAt: 1, grandTotal: 1, units: orderUnits } },
    ...identify,
    { $sort: { placedAt: 1 } },
    { $group: {
      _id: "$buyer", account: { $last: "$account" }, name: { $last: "$contact.name" }, phone: { $last: "$contact.phone" }, email: { $last: "$contact.email" },
      units: sum("$units"), spent: sum("$grandTotal"), orders: sum(1), lifeOrders: { $sum: 1 }, firstAt: { $first: "$placedAt" }, lastAt: { $last: "$placedAt" },
    } },
    { $set: {
      userId: { $toString: "$account" },
      segment: { $switch: {
        branches: [
          { case: { $and: [{ $eq: ["$lifeOrders", 1] }, { $gte: ["$lastAt", ago(30)] }] }, then: "new" },
          { case: { $eq: ["$lifeOrders", 1] }, then: "once" },
          { case: { $lt: ["$lastAt", ago(90)] }, then: "away" },
          { case: { $gte: ["$lifeOrders", 5] }, then: "loyal" },
        ], default: "repeat",
      } },
    } },
    { $unset: "account" },
  ];
  const active = { $match: { orders: { $gt: 0 } } };
  // The segment filter shows everyone in it, also people who did not order in the period ("Slipping away" would be empty otherwise).
  const listed: PipelineStage.FacetPipelineStage[] = [
    f.segment ? { $match: { segment: f.segment } } : active,
    ...(re ? [{ $match: { $or: [{ name: re }, { phone: re }, { email: re }] } }] : []),
  ];
  type Out = { rows: Buyer[]; total: { n: number }[]; top: Buyer[]; kpi: { buyers: number; units: number; spent: number; orders: number; repeat: number }[]; top10: { units: number }[]; segments: { _id: Segment; n: number }[] };
  const [r] = await Order.aggregate<Out>([...people, { $facet: {
    rows: [...listed, { $sort: f.sort }, { $skip: f.skip }, { $limit: f.limit }],
    total: [...listed, { $count: "n" }],
    top: [active, { $sort: { units: -1, spent: -1, _id: 1 } }, { $limit: 3 }],
    kpi: [active, { $group: { _id: null, buyers: { $sum: 1 }, units: { $sum: "$units" }, spent: { $sum: "$spent" }, orders: { $sum: "$orders" }, repeat: { $sum: { $cond: [{ $gt: ["$lifeOrders", 1] }, 1, 0] } } } }],
    top10: [active, { $sort: { units: -1 } }, { $limit: 10 }, { $group: { _id: null, units: { $sum: "$units" } } }],
    segments: [{ $group: { _id: "$segment", n: { $sum: 1 } } }],
  } }]).allowDiskUse(true);

  // Favourite product (most units in the period, or ever when they bought nothing in it) for the people on this page only.
  const ids = r.rows.map((b) => b._id);
  const fav = ids.length ? await Order.aggregate<{ _id: string; name: string }>([
    { $match: SALES }, { $project: { userId: 1, contact: 1, placedAt: 1, items: 1 } }, ...identify, { $match: { buyer: { $in: ids } } }, { $unwind: "$items" },
    { $group: { _id: { b: "$buyer", p: { $ifNull: ["$items.productId", "$items.sku"] } }, name: { $last: "$items.productName" }, recent: sum({ $add: ["$items.quantity", "$items.freeQuantity"] }), ever: { $sum: { $add: ["$items.quantity", "$items.freeQuantity"] } } } },
    { $sort: { recent: -1, ever: -1, _id: 1 } }, { $group: { _id: "$_id.b", name: { $first: "$name" } } },
  ]).allowDiskUse(true) : [];
  const favourite = new Map(fav.map((x) => [x._id, x.name]));
  const count = Object.fromEntries(r.segments.map((s) => [s._id, s.n]));
  return {
    rows: r.rows.map((b) => ({ ...b, favourite: favourite.get(b._id) ?? null })), total: r.total[0]?.n ?? 0, top: r.top,
    kpi: { ...(r.kpi[0] ?? { buyers: 0, units: 0, spent: 0, orders: 0, repeat: 0 }), top10Units: r.top10[0]?.units ?? 0 },
    segments: Object.fromEntries((Object.keys(SEGMENTS) as Segment[]).map((k) => [k, count[k] ?? 0])) as Record<Segment, number>,
  };
}

export type RecentSale = { orderNumber: string; placedAt: Date; name: string; units: number; total: number; buyer: string };
/** The newest sales with who placed them. */
export async function recentSales(limit = 8): Promise<RecentSale[]> {
  await db();
  return Order.aggregate<RecentSale>([
    { $match: SALES }, { $sort: { placedAt: -1 } }, { $limit: limit }, ...identify,
    { $project: { _id: 0, orderNumber: 1, placedAt: 1, name: "$contact.name", units: orderUnits, total: "$grandTotal", buyer: 1 } }, { $sort: { placedAt: -1 } },
  ]);
}

export type BuyerDetail = {
  userId: string | null; name: string; phone: string; email: string | null; orders: number; units: number; spent: number; firstAt: Date; lastAt: Date;
  products: { name: string; units: number; spent: number; orders: number }[]; months: { label: string; units: number }[];
  recent: { orderNumber: string; status: string; placedAt: Date; units: number; total: number }[];
};

/** Everything one person bought. `key` is an account id or a guest's mobile number, as produced by `identify`. */
export async function buyerDetail(key: string): Promise<BuyerDetail | null> {
  await db();
  type R = { orderNumber: string; status: string; placedAt: Date; grandTotal: number; contact: { name: string; phone: string; email?: string }; account?: unknown; items: { productId?: unknown; sku: string; productName: string; quantity: number; freeQuantity: number; lineTotal: number }[] };
  const rows = await Order.aggregate<R>([
    { $match: SALES }, { $project: { orderNumber: 1, status: 1, placedAt: 1, grandTotal: 1, contact: 1, userId: 1, items: 1 } },
    ...identify, { $match: { buyer: key } }, { $sort: { placedAt: -1 } },
  ]).allowDiskUse(true);
  if (!rows.length) return null;
  const units = (o: R) => o.items.reduce((n, i) => n + i.quantity + i.freeQuantity, 0);
  const products = new Map<string, { name: string; units: number; spent: number; orders: number }>();
  for (const o of rows) for (const i of o.items) {
    const id = String(i.productId ?? i.sku);
    const p = products.get(id) ?? { name: i.productName, units: 0, spent: 0, orders: 0 };
    p.units += i.quantity + i.freeQuantity; p.spent += i.lineTotal; p.orders++;
    products.set(id, p);
  }
  const ym = (d: Date) => storeDay(d).slice(0, 7); // YYYY-MM
  const [y, m] = ym(new Date()).split("-").map(Number);
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 12 + i, 1));
    const id = d.toISOString().slice(0, 7);
    return { label: d.toLocaleDateString(DATE_LOCALE, { month: "short", year: "2-digit", timeZone: "UTC" }), units: rows.filter((o) => ym(o.placedAt) === id).reduce((n, o) => n + units(o), 0) };
  });
  const last = rows[0];
  return {
    userId: last.account ? String(last.account) : null, name: last.contact.name, phone: last.contact.phone, email: last.contact.email ?? null,
    orders: rows.length, units: rows.reduce((n, o) => n + units(o), 0), spent: rows.reduce((n, o) => n + o.grandTotal, 0), firstAt: rows.at(-1)!.placedAt, lastAt: last.placedAt,
    products: [...products.values()].sort((a, b) => b.units - a.units || b.spent - a.spent), months,
    recent: rows.slice(0, 20).map((o) => ({ orderNumber: o.orderNumber, status: o.status, placedAt: o.placedAt, units: units(o), total: o.grandTotal })),
  };
}
