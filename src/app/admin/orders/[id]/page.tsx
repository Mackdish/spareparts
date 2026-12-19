import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Phone, Printer } from "lucide-react";
import { updateOrderStatusAction } from "@/app/admin/actions";
import { PageTitle, Panel, StatusPill } from "@/components/admin/ui";
import { WhatsAppIcon } from "@/components/layout/whatsapp-float";
import { OrderTimeline } from "@/components/orders/timeline";
import { getOrder } from "@/lib/admin-data";
import { DELIVERY, STATUS_LABEL } from "@/lib/config";
import { formatDateTime, formatKES, whatsappLink } from "@/lib/format";

export default async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const o = await getOrder(id);
  if (!o) notFound();
  const next: Record<string, string> = { awaiting_payment: "received", received: "confirmed", confirmed: "packed", packed: "dispatched", dispatched: "delivered" };
  return (
    <>
      <Link href="/admin/orders" className="mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-fg"><ChevronLeft className="size-4" /> Orders</Link>
      <PageTitle title={`Order ${o.order_number}`} sub={`Placed ${formatDateTime(o.created_at)}`} actions={<Link href={`/admin/orders/${o.id}/slip`} target="_blank" className="btn-outline btn-sm"><Printer className="size-4" /> Packing slip</Link>} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Panel title="Progress" action={<StatusPill status={o.status} />}><div className="p-5"><OrderTimeline status={o.status} history={o.history} /></div></Panel>
          <Panel title="Items">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-line">
                {o.items.map((i, n) => (
                  <tr key={n}><td className="px-5 py-3">{i.name}<span className="block font-mono text-xs text-muted">{i.part_number}</span></td><td className="px-3 py-3 text-muted">{i.quantity} × {formatKES(i.unit_price)}</td><td className="px-5 py-3 text-right font-semibold">{formatKES(i.line_total)}</td></tr>
                ))}
              </tbody>
              <tfoot className="border-t border-line text-sm">
                <tr><td colSpan={2} className="px-5 pt-3 text-muted">Subtotal</td><td className="px-5 pt-3 text-right">{formatKES(o.subtotal)}</td></tr>
                {o.discount > 0 && <tr><td colSpan={2} className="px-5 pt-1 text-muted">Discount {o.promo_code && `(${o.promo_code})`}</td><td className="px-5 pt-1 text-right">−{formatKES(o.discount)}</td></tr>}
                <tr><td colSpan={2} className="px-5 pt-1 text-muted">Delivery</td><td className="px-5 pt-1 text-right">{formatKES(o.delivery_fee)}</td></tr>
                <tr><td colSpan={2} className="px-5 py-3 font-bold">Total</td><td className="px-5 py-3 text-right font-display text-lg font-black">{formatKES(o.total)}</td></tr>
              </tfoot>
            </table>
          </Panel>
        </div>
        <div className="space-y-6">
          <Panel title="Update status">
            <form action={updateOrderStatusAction} className="space-y-3 p-5">
              <input type="hidden" name="id" value={o.id} />
              <select name="status" defaultValue={next[o.status] ?? o.status} className="field">
                {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              {o.payment_status !== "paid" && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="paid" className="size-4 accent-[#C8102E]" /> Mark as paid {o.payment_method === "mpesa" ? "(M-Pesa confirmed manually)" : "(cash / M-Pesa on delivery)"}</label>}
              <button className="btn-primary w-full">Save status</button>
              <p className="text-xs text-muted">Cancelling returns items to stock.</p>
            </form>
          </Panel>
          <Panel title="Customer">
            <div className="space-y-1 p-5 text-sm">
              <p className="font-semibold">{o.customer_name}</p>
              <p>{o.phone}</p>{o.email && <p>{o.email}</p>}
              <div className="flex gap-2 pt-3">
                <a href={`tel:${o.phone}`} className="btn-outline btn-sm"><Phone className="size-4" /> Call</a>
                <a href={whatsappLink(o.phone, `Hi ${o.customer_name.split(" ")[0]}, this is Clean Spares about your order ${o.order_number}.`)} target="_blank" rel="noopener" className="btn-whatsapp btn-sm"><WhatsAppIcon className="size-4" /> WhatsApp</a>
              </div>
            </div>
          </Panel>
          <Panel title="Delivery & payment">
            <dl className="grid grid-cols-[110px_1fr] gap-y-2 p-5 text-sm">
              <dt className="text-muted">Method</dt><dd>{DELIVERY[o.delivery_method].label}</dd>
              {o.county && <><dt className="text-muted">Location</dt><dd>{[o.town, o.county].filter(Boolean).join(", ")}</dd></>}
              {o.landmark && <><dt className="text-muted">Landmark</dt><dd>{o.landmark}</dd></>}
              <dt className="text-muted">Payment</dt><dd>{o.payment_method === "mpesa" ? "M-Pesa" : "Pay on delivery"} · <b className={o.payment_status === "paid" ? "text-emerald-600" : ""}>{o.payment_status}</b></dd>
              {o.notes && <><dt className="text-muted">Notes</dt><dd>{o.notes}</dd></>}
            </dl>
          </Panel>
        </div>
      </div>
    </>
  );
}
