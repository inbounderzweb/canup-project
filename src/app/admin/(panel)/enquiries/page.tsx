import type { Metadata } from "next";
import Link from "next/link";
import { Badge, PageHeader, Pagination, Table, formatDate } from "@/components/admin/ui";
import { requireAdminPage } from "@/server/auth/guard";
import { db } from "@/server/db";
import { Enquiry } from "@/server/models";
import { DEFAULT_PAGE_SIZE, pageParam, qs, sizeParam } from "@/server/admin/util";
import { ENQUIRY_TYPE_LABEL, type EnquiryType } from "@/lib/enquiry";

export const metadata: Metadata = { title: "Enquiries" };

type Row = { _id: unknown; type: EnquiryType | "message"; name: string; email: string; phone?: string; company?: string; abn?: string; city?: string; product?: string; quantity?: number; message: string; seenAt?: Date; createdAt: Date };

export default async function EnquiriesPage({ searchParams }: PageProps<"/admin/enquiries">) {
  await requireAdminPage("customers.read");
  const sp = await searchParams;
  const page = pageParam(sp.page);
  const size = sizeParam(sp.size);
  await db();
  const [total, rows] = await Promise.all([
    Enquiry.countDocuments({}),
    Enquiry.find({}).sort({ createdAt: -1 }).skip((page - 1) * size).limit(size).lean() as unknown as Promise<Row[]>,
  ]);
  const url = (o: Record<string, number>) => `/admin/enquiries?${qs({ size: size === DEFAULT_PAGE_SIZE ? "" : size, ...o })}`;
  return (
    <>
      <PageHeader title="Enquiries" subtitle={`${total.toLocaleString("en-US")} received from the website form`} />
      <Table head={["Received", "Type", "Customer", "Request", "Message"]} empty={rows.length ? undefined : "No enquiries yet."}>
        {rows.map((e) => (
          <tr key={String(e._id)} className="align-top">
            <td className="whitespace-nowrap text-a-muted">{formatDate(e.createdAt)}</td>
            <td><Badge>{e.type === "message" ? "Contact message" : ENQUIRY_TYPE_LABEL[e.type]}</Badge></td>
            <td>
              <p><Link className="font-medium text-a-accent underline" href={`/admin/enquiries/${String(e._id)}`}>{e.name}</Link>{!e.seenAt && <> <Badge tone="warn">new</Badge></>}</p>
              <p><a className="text-a-accent underline" href={`mailto:${e.email}`}>{e.email}</a></p>
              {e.phone && <p><a className="text-a-accent underline" href={`tel:${e.phone.replace(/\s/g, "")}`}>{e.phone}</a></p>}
              {(e.company || e.city) && <p className="text-a-muted">{[e.company, e.city].filter(Boolean).join(" · ")}</p>}
              {e.abn && <p className="text-a-muted">ABN {e.abn}</p>}
            </td>
            <td>{e.product ?? "—"}{e.quantity ? <p className="text-a-muted">Qty {e.quantity.toLocaleString("en-US")}</p> : null}</td>
            <td className="max-w-md"><p className="line-clamp-2 break-words">{e.message}</p><Link className="text-xs text-a-accent underline" href={`/admin/enquiries/${String(e._id)}`}>Open</Link></td>
          </tr>
        ))}
      </Table>
      <Pagination page={page} pages={Math.max(1, Math.ceil(total / size))} total={total} size={size} href={(p) => url({ page: p })} sizeHref={(n) => url({ size: n })} />
    </>
  );
}
