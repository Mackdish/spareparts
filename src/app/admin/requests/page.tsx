import Link from "next/link";
import { Phone } from "lucide-react";
import { updateRequestAction } from "@/app/admin/actions";
import { PageTitle, StatusPill } from "@/components/admin/ui";
import { WhatsAppIcon } from "@/components/layout/whatsapp-float";
import { listRequests } from "@/lib/admin-data";
import { formatDateTime, whatsappLink } from "@/lib/format";

export const metadata = { title: "Part requests" };
const TABS = ["", "new", "quoted", "won", "lost"];

export default async function AdminRequests({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const requests = await listRequests(status || undefined);
  return (
    <>
      <PageTitle title="Part requests" sub="Quote fast – most customers buy from whoever replies first." />
      <div className="mb-4 flex w-fit gap-1 rounded-[12px] bg-elevated p-1 ring-1 ring-line">
        {TABS.map((t) => <Link key={t} href={t ? `?status=${t}` : "?"} className={`rounded-[9px] px-3 py-1.5 text-sm font-semibold capitalize ${(status ?? "") === t ? "bg-graphite text-white dark:bg-white dark:text-graphite" : "text-muted hover:text-fg"}`}>{t || "All"}</Link>)}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {requests.map((r) => (
          <article key={r.id} className="rounded-[12px] border border-line bg-elevated p-5">
            <div className="flex items-start gap-4">
              {r.photo_url ? <a href={r.photo_url} target="_blank" rel="noopener"><img src={r.photo_url} alt="Old part" className="size-20 rounded-lg object-cover" /></a> : <div className="grid size-20 shrink-0 place-items-center rounded-lg bg-surface text-xs text-muted">No photo</div>}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2"><h2 className="font-bold">{r.make} {r.model} {r.year ?? ""}</h2><StatusPill status={r.status} /></div>
                <p className="mt-1 text-sm">{r.description}</p>
                <p className="mt-1 font-mono text-xs text-muted">{r.chassis_number || "No chassis no."}</p>
                <p className="mt-2 text-xs text-muted">{r.name} · {r.phone} · {formatDateTime(r.created_at)}</p>
              </div>
            </div>
            <form action={updateRequestAction} className="mt-4 grid grid-cols-1 gap-2 border-t border-line pt-4 sm:grid-cols-[1fr_1fr_auto]">
              <input type="hidden" name="id" value={r.id} />
              <select name="status" defaultValue={r.status} className="field h-10 text-sm"><option value="new">New</option><option value="quoted">Quoted</option><option value="won">Won</option><option value="lost">Lost</option></select>
              <input name="quoted_price" type="number" defaultValue={r.quoted_price ?? ""} placeholder="Quote (Ksh)" className="field h-10 text-sm" />
              <button className="btn-dark btn-sm">Save</button>
              <input name="admin_notes" defaultValue={r.admin_notes ?? ""} placeholder="Internal notes" className="field h-10 text-sm sm:col-span-3" />
            </form>
            <div className="mt-3 flex gap-2">
              <a href={`tel:${r.phone}`} className="btn-outline btn-sm"><Phone className="size-4" /> Call</a>
              <a href={whatsappLink(r.phone, `Hi ${r.name.split(" ")[0]}, Clean Spares here about your ${r.make} ${r.model} part request (${r.description}). `)} target="_blank" rel="noopener" className="btn-whatsapp btn-sm"><WhatsAppIcon className="size-4" /> Reply on WhatsApp</a>
            </div>
          </article>
        ))}
        {!requests.length && <p className="text-muted">No requests.</p>}
      </div>
    </>
  );
}
