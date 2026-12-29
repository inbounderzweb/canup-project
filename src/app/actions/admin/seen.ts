"use server";

import { isValidObjectId } from "mongoose";
import { requireAdmin } from "@/server/auth/guard";
import { db } from "@/server/db";
import { Enquiry, Order } from "@/server/models";

/** Marks an order or enquiry as opened (shared by all staff). Only the first opening is recorded. */
export async function markSeen(kind: "order" | "enquiry", id: string): Promise<void> {
  if (!isValidObjectId(id)) return;
  await requireAdmin(kind === "order" ? "orders.read" : "customers.read");
  await db();
  const model = kind === "order" ? Order : Enquiry;
  await (model as typeof Enquiry).updateOne({ _id: id, seenAt: null }, { seenAt: new Date() }, { timestamps: false });
}
