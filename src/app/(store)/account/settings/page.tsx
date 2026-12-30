import type { Metadata } from "next";
import Link from "next/link";
import { Types } from "mongoose";
import { db } from "@/server/db";
import { Session } from "@/server/models";
import { requireCustomerPage } from "@/server/auth/customer-session";
import { getProfile } from "@/server/customer/profile";
import { Card } from "@/components/account/ui";
import { PasswordForm } from "@/components/account/password-form";
import { SettingsActions } from "@/components/account/settings-actions";
import { fmtDate } from "@/lib/format";

export const metadata: Metadata = { title: "Account Settings", robots: { index: false } };

export default async function SettingsPage() {
  const me = await requireCustomerPage("/account/settings");
  const p = await getProfile(me.id);
  await db();
  const now = new Date();
  const sessions = (await Session.find({ userId: new Types.ObjectId(me.id), kind: "CUSTOMER", revokedAt: null, expiresAt: { $gt: now }, idleExpiresAt: { $gt: now } }, "deviceLabel authMethod lastSeenAt createdAt").sort({ lastSeenAt: -1 }).limit(10).lean()) as unknown as { _id: Types.ObjectId; deviceLabel?: string; authMethod: string; lastSeenAt?: Date; createdAt: Date }[];
  return (
    <div className="space-y-5">
      <h1 className="font-heading text-[28px] text-heading">Account settings</h1>
      <Card title="Account"><dl className="space-y-1.5 text-sm text-ink">
        <div className="flex justify-between gap-4"><dt>Name</dt><dd>{p?.name || "—"}</dd></div>
        <div className="flex justify-between gap-4"><dt>Email</dt><dd className="break-all">{p?.email || "—"}</dd></div>
        <div className="flex justify-between gap-4"><dt>Phone</dt><dd>{p?.mobile || "—"}</dd></div>
        <div className="flex justify-between gap-4"><dt>Member since</dt><dd>{p ? fmtDate(p.createdAt) : ""}</dd></div>
      </dl><p className="mt-3 text-sm"><Link href="/account/profile" className="underline">Edit profile</Link> · <Link href="/account/addresses" className="underline">Manage addresses</Link></p></Card>
      <Card title="Sign-in methods"><ul className="text-sm text-ink"><li>Email and password: {p?.authProviders.includes("password") ? "enabled" : "not set up. Set a password below to use it."}</li><li>Google: {p?.authProviders.includes("google") ? `linked (${p.googleEmail})` : "not linked. Sign in with Google using the same email to link it."}</li></ul></Card>
      <Card title="Password"><PasswordForm hasPassword={!!p?.authProviders.includes("password")} /></Card>
      <Card title="Active sessions">
        <ul className="space-y-2 text-sm text-ink">{sessions.map((s) => <li key={String(s._id)} className="flex justify-between gap-3"><span>{s.deviceLabel ?? "Browser"} · {s.authMethod === "GOOGLE" ? "Google" : "Email"}{String(s._id) === me.sessionId && <b className="ml-2 text-green-700">This device</b>}</span><span className="text-xs text-body">Active {fmtDate(s.lastSeenAt ?? s.createdAt, true)}</span></li>)}</ul>
        <div className="mt-4"><SettingsActions deletionRequested={!!p?.deletionRequestedAt} /></div>
        {p?.deletionRequestedAt && <p className="mt-3 rounded-lg bg-orange-50 px-3 py-2 text-sm text-orange-900">Deletion requested on {fmtDate(p.deletionRequestedAt)}. Order and payment records are retained as required.</p>}
      </Card>
    </div>
  );
}
