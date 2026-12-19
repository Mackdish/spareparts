import Link from "next/link";
import { AlertTriangle, ArrowRight, Banknote, ClipboardList, Inbox, PackageCheck, Users } from "lucide-react";
import { PageTitle, Panel, StatusPill } from "@/components/admin/ui";
import { getOverview } from "@/lib/admin-data";
import { formatDateTime, formatKES } from "@/lib/format";

export const metadata = { title: "Overview" };

export default async function AdminHome() {
  const o = await getOverview();
  const max = Math.max(1, ...o.daily.map((d) => d.total));
  const stats = [
    { label: "Today's sales", value: formatKES(o.todaySales), sub: `${o.todayOrders} order${o.todayOrders === 1 ? "" : "s"} today`, icon: Banknote, href: "/admin/orders" },
    { label: "Orders this week", value: String(o.weekOrders), sub: `${o.awaiting} awaiting payment`, icon: ClipboardList, href: "/admin/orders" },
    { label: "To fulfil", value: String(o.toFulfil), sub: "Received · confirmed · packed", icon: PackageCheck, href: "/admin/orders?status=received" },
    { label: "New part requests", value: String(o.newRequests), sub: `${o.pendingTrade} trade application${o.pendingTrade === 1 ? "" : "s"} pending`, icon: Inbox, href: "/admin/requests" },
  ];
  return (
    <>
      <PageTitle title="Overview" sub={new Date().toLocaleDateString("en-KE", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Nairobi" })} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, sub, icon: Icon, href }) => (
          <Link key={label} href={href} className="rounded-[12px] border border-line bg-elevated p-4 transition hover:border-fg/25 sm:p-5">
            <div className="flex items-center justify-between"><p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p><Icon className="size-4 text-brand" /></div>
            <p className="mt-2 font-display text-2xl font-black sm:text-3xl">{value}</p>
            <p className="mt-1 text-xs text-muted">{sub}</p>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Sales – last 7 days">
          <div className="flex h-48 items-end gap-2 px-5 pb-4 pt-6">
            {o.daily.map((d) => (
              <div key={d.day} className="flex flex-1 flex-col items-center gap-2">
                <span className="text-[10px] font-semibold text-muted">{d.total ? `${Math.round(d.total / 1000)}k` : ""}</span>
                <div className="w-full rounded-t-md bg-brand/85 transition-all" style={{ height: `${Math.max(2, (d.total / max) * 120)}px` }} title={formatKES(d.total)} />
                <span className="text-[11px] text-muted">{new Date(d.day).toLocaleDateString("en-KE", { weekday: "short", timeZone: "Africa/Nairobi" })}</span>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Top-selling parts" action={<span className="text-xs text-muted">Last 30 days</span>}>
          <ol className="divide-y divide-line">
            {o.top.length ? o.top.map((t, i) => (
              <li key={t.part_number} className="flex items-center gap-3 px-5 py-3 text-sm">
                <span className="grid size-6 place-items-center rounded-full bg-surface text-xs font-bold">{i + 1}</span>
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{t.name}</span><span className="font-mono text-xs text-muted">{t.part_number}</span></span>
                <span className="text-right"><b>{t.qty}</b> sold<span className="block text-xs text-muted">{formatKES(t.revenue)}</span></span>
              </li>
            )) : <li className="px-5 py-6 text-sm text-muted">No sales yet.</li>}
          </ol>
        </Panel>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Recent orders" action={<Link href="/admin/orders" className="flex items-center gap-1 text-xs font-semibold text-brand">All orders <ArrowRight className="size-3" /></Link>}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <tbody className="divide-y divide-line">
                {o.recent.map((r) => (
                  <tr key={r.id} className="hover:bg-surface">
                    <td className="px-5 py-3"><Link href={`/admin/orders/${r.id}`} className="font-mono font-semibold hover:text-brand">{r.order_number}</Link><span className="block text-xs text-muted">{formatDateTime(r.created_at)}</span></td>
                    <td className="px-3 py-3">{r.customer_name}<span className="block text-xs text-muted">{r.phone}</span></td>
                    <td className="px-3 py-3"><StatusPill status={r.status} /></td>
                    <td className="px-5 py-3 text-right font-semibold">{formatKES(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="Low-stock alerts" action={<span className="flex items-center gap-1 text-xs font-semibold text-amber-600"><AlertTriangle className="size-3.5" /> {o.lowStock.length}</span>}>
          <ul className="max-h-80 divide-y divide-line overflow-y-auto">
            {o.lowStock.length ? o.lowStock.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                <Link href={`/admin/products/${p.id}`} className="min-w-0 flex-1 hover:text-brand"><span className="block truncate font-semibold">{p.name}</span><span className="font-mono text-xs text-muted">{p.part_number}</span></Link>
                <span className={`chip ${p.stock_qty === 0 ? "bg-brand text-white" : "bg-sun/40 text-graphite"}`}>{p.stock_qty} left</span>
              </li>
            )) : <li className="px-5 py-6 text-sm text-muted">All stock levels healthy.</li>}
          </ul>
        </Panel>
      </div>
      {o.pendingTrade > 0 && (
        <Link href="/admin/customers" className="mt-6 flex items-center gap-3 rounded-[12px] border border-sun bg-sun/15 p-4 text-sm font-semibold"><Users className="size-5" /> {o.pendingTrade} trade application{o.pendingTrade > 1 ? "s" : ""} waiting for approval <ArrowRight className="ml-auto size-4" /></Link>
      )}
    </>
  );
}
