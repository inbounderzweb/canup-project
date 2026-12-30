import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, PageHeader, formatDate } from "@/components/admin/ui";
import { MarkSeen } from "@/components/admin/unread";
import { requireAdminPage } from "@/server/auth/guard";
import { db } from "@/server/db";
import { Enquiry } from "@/server/models";
import { objectIdRe } from "@/server/admin/util";
import { ENQUIRY_TYPE_LABEL, type EnquiryType } from "@/lib/enquiry";

export const metadata: Metadata = { title: "Enquiry" };

type E = { _id: unknown; type: EnquiryType | "message"; name: string; email: string; phone?: string; company?: string; abn?: string; city?: string; product?: string; quantity?: number; message: string; createdAt: Date };

export default async function EnquiryDetail({ params }: PageProps<"/admin/enquiries/[id]">) {
  await requireAdminPage("customers.read");
  const { id } = await params;
  if (!objectIdRe.test(id)) notFound();
  await db();
  const e = (await Enquiry.findById(id).lean()) as unknown as E | null;
  if (!e) notFound();
  const rows: [string, React.ReactNode][] = [
    ["Type of enquiry", e.type === "message" ? "Contact message" : ENQUIRY_TYPE_LABEL[e.type]],
    ["Email", <a key="e" className="text-a-accent underline" href={`mailto:${e.email}`}>{e.email}</a>],
    ["Phone", e.phone ? <a key="p" className="text-a-accent underline" href={`tel:${e.phone.replace(/\s/g, "")}`}>{e.phone}</a> : "—"],
    ["Company", e.company ?? "—"],
    ["ABN", e.abn ?? "—"],
    ["City / country", e.city ?? "—"],
    ["Product", e.product ?? "—"],
    ["Quantity", e.quantity?.toLocaleString("en-US") ?? "—"],
  ];
  return (
    <>
      <MarkSeen kind="enquiry" id={id} />
      <PageHeader title={e.name} subtitle={`Received ${formatDate(e.createdAt)}`} actions={<Link href="/admin/enquiries" className="text-sm text-a-muted underline">Back to enquiries</Link>} />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Card title="Details">
          <dl className="space-y-2 text-sm">
            {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-a-muted">{k}</dt><dd className="min-w-0 text-right break-words">{v}</dd></div>)}
          </dl>
        </Card>
        <Card title="Message"><p className="text-sm break-words whitespace-pre-wrap">{e.message}</p></Card>
      </div>
    </>
  );
}
