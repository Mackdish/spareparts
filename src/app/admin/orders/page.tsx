import Link from "next/link";
import { PageTitle, StatusPill } from "@/components/admin/ui";
import { listOrders } from "@/lib/admin-data";
import { DELIVERY, STATUS_LABEL } from "@/lib/config";
import { formatDateTime, formatKES } from "@/lib/format";

export const metadata = { title: "Orders" };
const TABS = ["", "awaiting_payment", "received", "confirmed", "packed", "dispatched", "delivered", "cancelled"];

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const { status, q } = await searchParams;
  const orders = await listOrders(status || undefined, 300, q);
  return (
    <>
      <PageTitle title="Orders" sub={`${orders.length} order${orders.length === 1 ? "" : "s"}`} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex gap-1 overflow-x-auto rounded-[12px] bg-elevated p-1 ring-1 ring-line scrollbar-none">
          {TABS.map((t) => (
            <Link key={t} href={t ? `?status=${t}` : "?"} className={`shrink-0 rounded-[9px] px-3 py-1.5 text-sm font-semibold ${(status ?? "") === t ? "bg-graphite text-white dark:bg-white dark:text-graphite" : "text-muted hover:text-fg"}`}>{t ? STATUS_LABEL[t] : "All"}</Link>
          ))}
        </div>
        <form className="ml-auto">
          {status && <input type="hidden" name="status" value={status} />}
          <input name="q" defaultValue={q} placeholder="Search order, name, phone" className="field h-10 w-64 text-sm" />
        </form>
      </div>
      <div className="overflow-x-auto rounded-[12px] border border-line bg-elevated">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-surface text-left text-xs uppercase tracking-wider text-muted">
            <tr><th className="px-4 py-3">Order</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Items</th><th className="px-4 py-3">Delivery</th><th className="px-4 py-3">Payment</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Total</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-surface">
                <td className="px-4 py-3"><Link href={`/admin/orders/${o.id}`} className="font-mono font-semibold text-brand hover:underline">{o.order_number}</Link><span className="block text-xs text-muted">{formatDateTime(o.created_at)}</span></td>
                <td className="px-4 py-3">{o.customer_name}<span className="block text-xs text-muted">{o.phone}</span></td>
                <td className="px-4 py-3 text-xs text-muted">{o.items.reduce((a, i) => a + i.quantity, 0)} item(s)</td>
                <td className="px-4 py-3 text-xs">{DELIVERY[o.delivery_method].label}{o.town && <span className="block text-muted">{o.town}</span>}</td>
                <td className="px-4 py-3 text-xs">{o.payment_method === "mpesa" ? "M-Pesa" : "On delivery"}<span className={`block ${o.payment_status === "paid" ? "text-emerald-600" : "text-muted"}`}>{o.payment_status}</span></td>
                <td className="px-4 py-3"><StatusPill status={o.status} /></td>
                <td className="px-4 py-3 text-right font-semibold">{formatKES(o.total)}</td>
              </tr>
            ))}
            {!orders.length && <tr><td colSpan={7} className="px-4 py-10 text-center text-muted">No orders.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
