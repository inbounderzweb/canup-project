import "server-only";
import { db } from "@/server/db";
import { Address, User } from "@/server/models";

export type ProfileDTO = {
  id: string; name: string; email: string; googleEmail: string; mobile: string; alternativePhone: string;
  avatarUrl: string; dateOfBirth: string; gender: string; authProviders: ("password" | "google")[]; createdAt: string; deletionRequestedAt: string | null;
  completion: { percent: number; missing: string[] };
};

/** Profile completeness: what a customer can still add to make delivery and support smoother. */
export function completion(p: { name?: string; mobile?: string; email?: string; avatarUrl?: string; dateOfBirth?: string; gender?: string }, addressCount: number) {
  const items: [string, boolean][] = [
    ["Full name", !!p.name], ["Phone number", !!p.mobile], ["Email address", !!p.email],
    ["Profile photo", !!p.avatarUrl], ["Date of birth", !!p.dateOfBirth], ["Gender", !!p.gender], ["A saved address", addressCount > 0],
  ];
  return { percent: Math.round((items.filter(([, ok]) => ok).length / items.length) * 100), missing: items.filter(([, ok]) => !ok).map(([n]) => n) };
}

export async function getProfile(userId: string): Promise<ProfileDTO | null> {
  await db();
  const u = (await User.findOne({ _id: userId, deletedAt: null }, "+passwordHash name email mobile alternativePhone avatarUrl dateOfBirth gender google createdAt deletionRequestedAt").lean()) as unknown as
    { _id: unknown; name?: string; email?: string; mobile?: string; passwordHash?: string; alternativePhone?: string; avatarUrl?: string; dateOfBirth?: Date; gender?: string | null; google?: { sub?: string; email?: string } | null; createdAt: Date; deletionRequestedAt?: Date } | null;
  if (!u) return null;
  const addresses = await Address.countDocuments({ userId, deletedAt: null });
  const base = { name: u.name ?? "", mobile: u.mobile ?? "", email: u.email ?? "", avatarUrl: u.avatarUrl ?? "", dateOfBirth: u.dateOfBirth ? u.dateOfBirth.toISOString().slice(0, 10) : "", gender: u.gender ?? "" };
  return {
    id: String(u._id), ...base, googleEmail: u.google?.sub ? u.google.email ?? u.email ?? "" : "", alternativePhone: u.alternativePhone ?? "",
    authProviders: [...(u.passwordHash ? ["password" as const] : []), ...(u.google?.sub ? ["google" as const] : [])], createdAt: u.createdAt.toISOString(),
    deletionRequestedAt: u.deletionRequestedAt?.toISOString() ?? null, completion: completion(base, addresses),
  };
}

export async function updateProfile(userId: string, v: { name: string; mobile?: string; alternativePhone?: string; dateOfBirth?: string; gender?: string }) {
  await db();
  const set: Record<string, unknown> = { name: v.name, gender: v.gender || null };
  const unset: Record<string, 1> = {};
  if (v.mobile) set.mobile = v.mobile; else unset.mobile = 1;
  if (v.alternativePhone) set.alternativePhone = v.alternativePhone; else unset.alternativePhone = 1;
  if (v.dateOfBirth) set.dateOfBirth = new Date(`${v.dateOfBirth}T00:00:00Z`); else unset.dateOfBirth = 1;
  // Whitelisted fields only: email, roles and status are never writable here. The phone number is for contact, not sign-in.
  await User.updateOne({ _id: userId, deletedAt: null }, { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) });
}

