"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/server/db";
import { User } from "@/server/models";
import { getCustomer, revokeCustomerSessions, destroyCustomerSession } from "@/server/auth/customer-session";
import { rateLimit } from "@/server/auth/rate-limit";
import { updateProfile } from "@/server/customer/profile";
import { fieldErrors, objectId, profileInput } from "@/server/customer/schemas";
import { deleteAddress, saveAddress, setDefaultAddress, type AddressDTO } from "@/server/customer/addresses";
import { addToWishlist, removeFromWishlist } from "@/server/customer/wishlist";
import { reorderLines, type ReorderResult } from "@/server/customer/orders";
import { auditCustomer } from "@/server/customer/audit";

type Res = { ok: true; message?: string } | { ok: false; error: string; fields?: Record<string, string> };
const SIGN_IN = { ok: false as const, error: "Please sign in to continue." };

export async function updateProfileAction(raw: unknown): Promise<Res> {
  const c = await getCustomer(); if (!c) return SIGN_IN;
  const p = profileInput.safeParse(raw); // .strict(): email / role fields from the client are rejected
  if (!p.success) return { ok: false, error: "Please check the highlighted fields.", fields: fieldErrors(p.error) };
  if (p.data.alternativePhone && p.data.alternativePhone === p.data.mobile) return { ok: false, error: "The alternative number must differ from your main number.", fields: { alternativePhone: "Must differ from your main number" } };
  try { await updateProfile(c.id, p.data); } catch (e) {
    if ((e as { code?: number }).code === 11000) return { ok: false, error: "Please check the highlighted fields.", fields: { mobile: "This number is already used on another account" } };
    throw e;
  }
  await auditCustomer(c.id, "customer.profile.update", "User", c.id, { fields: Object.keys(p.data) });
  revalidatePath("/account", "layout");
  return { ok: true, message: "Profile updated." };
}

// ── Addresses ──
export async function saveAddressAction(raw: unknown): Promise<{ ok: true; address: AddressDTO } | { ok: false; error: string; fields?: Record<string, string> }> {
  const c = await getCustomer(); if (!c) return SIGN_IN;
  const r = await saveAddress(c.id, raw); // userId from the session; any userId in `raw` is stripped by the schema
  if (r.ok) { await auditCustomer(c.id, "customer.address.save", "Address", r.address.id); revalidatePath("/account", "layout"); }
  return r;
}
export async function deleteAddressAction(id: string): Promise<Res> {
  const c = await getCustomer(); if (!c) return SIGN_IN;
  if (!objectId.safeParse(id).success) return { ok: false, error: "Address not found." };
  const r = await deleteAddress(c.id, id);
  if (r.ok) { await auditCustomer(c.id, "customer.address.delete", "Address", id); revalidatePath("/account", "layout"); return { ok: true, message: "Address removed." }; }
  return { ok: false, error: r.error ?? "Address not found." };
}
export async function setDefaultAddressAction(id: string): Promise<Res> {
  const c = await getCustomer(); if (!c) return SIGN_IN;
  if (!objectId.safeParse(id).success) return { ok: false, error: "Address not found." };
  const r = await setDefaultAddress(c.id, id);
  if (r.ok) { revalidatePath("/account", "layout"); return { ok: true, message: "Default address updated." }; }
  return { ok: false, error: r.error ?? "Address not found." };
}

// ── Wishlist ──
export async function toggleWishlist(productId: string, on: boolean, variantId?: string | null): Promise<Res> {
  const c = await getCustomer(); if (!c) return { ok: false, error: "Sign in to save items to your wishlist." };
  if (!objectId.safeParse(productId).success) return { ok: false, error: "Product not found." };
  if (variantId && !objectId.safeParse(variantId).success) return { ok: false, error: "That size is not available." };
  if (!(await rateLimit(`wish:${c.id}`, 120, 600))) return { ok: false, error: "Too many changes. Slow down a little." };
  const r: { ok: boolean; error?: string } = on ? await addToWishlist(c.id, productId, variantId) : await removeFromWishlist(c.id, productId);
  if (!r.ok) return { ok: false, error: r.error ?? "Could not update wishlist." };
  revalidatePath("/account/wishlist");
  return { ok: true };
}

// ── Orders ──
export async function reorderAction(orderNumber: string): Promise<ReorderResult> {
  const c = await getCustomer(); if (!c) return { ok: false, error: "Please sign in to continue." };
  return reorderLines(c.id, orderNumber);
}

// ── Account / security ──
export async function requestAccountDeletion(): Promise<Res> {
  const c = await getCustomer(); if (!c) return SIGN_IN;
  await db();
  await User.updateOne({ _id: c.id, deletionRequestedAt: null }, { deletionRequestedAt: new Date() });
  await auditCustomer(c.id, "customer.deletion.request", "User", c.id);
  revalidatePath("/account", "layout");
  return { ok: true, message: "Deletion requested. Our team will process it; order and payment records are retained as the law requires." };
}
export async function cancelAccountDeletion(): Promise<Res> {
  const c = await getCustomer(); if (!c) return SIGN_IN;
  await db();
  await User.updateOne({ _id: c.id }, { $unset: { deletionRequestedAt: 1 } });
  await auditCustomer(c.id, "customer.deletion.cancel", "User", c.id);
  revalidatePath("/account", "layout");
  return { ok: true, message: "Deletion request cancelled." };
}
export async function logoutEverywhere(): Promise<void> {
  const c = await getCustomer(); if (!c) return;
  await revokeCustomerSessions(c.id);
  await destroyCustomerSession();
  await auditCustomer(c.id, "customer.logout.all", "User", c.id);
}
