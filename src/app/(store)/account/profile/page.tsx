import type { Metadata } from "next";
import { requireCustomerPage } from "@/server/auth/customer-session";
import { getProfile } from "@/server/customer/profile";
import { ProfileForm } from "@/components/account/profile-form";

export const metadata: Metadata = { title: "My Profile", robots: { index: false } };

export default async function ProfilePage() {
  const me = await requireCustomerPage("/account/profile");
  const p = await getProfile(me.id);
  if (!p) return null;
  return (
    <div className="space-y-5">
      <div><h1 className="font-heading text-[28px] text-heading">My profile</h1>
        <div className="mt-2 h-2 max-w-sm overflow-hidden rounded-full bg-surface"><div className="h-full bg-navy" style={{ width: `${p.completion.percent}%` }} /></div>
        <p className="mt-1 text-xs text-body">{p.completion.percent}% complete{p.completion.missing.length ? ` · missing: ${p.completion.missing.join(", ")}` : ""}</p></div>
      <ProfileForm p={p} />
    </div>
  );
}
