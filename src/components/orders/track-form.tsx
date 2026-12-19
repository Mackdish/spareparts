"use client";
import { useActionState } from "react";
import { Loader2, Search } from "lucide-react";
import { trackAction, type TrackState } from "@/app/actions/track";
import { DELIVERY, STATUS_LABEL } from "@/lib/config";
import { formatDate, formatKES } from "@/lib/format";
import { OrderTimeline } from "./timeline";

export function TrackForm({ initialOrder }: { initialOrder: string }) {
  const [state, action, pending] = useActionState<TrackState, FormData>(trackAction, {});
  const r = state.result;
  return (
    <>
      <form action={action} className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <div><label className="label" htmlFor="order">Order number</label><input id="order" name="order" defaultValue={state.order ?? initialOrder} placeholder="CS10023" className="field uppercase" required /></div>
        <div><label className="label" htmlFor="phone">Phone number</label><input id="phone" name="phone" inputMode="tel" placeholder="07XX XXX XXX" className="field" required /></div>
        <button className="btn-primary self-end">{pending ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />} Track</button>
      </form>
      {state.error && <p className="mt-4 rounded-[12px] bg-brand-50 p-3 text-sm font-semibold text-brand dark:bg-brand/10">{state.error}</p>}
      {r && (
        <div className="mt-8 animate-fade-up space-y-5">
          <div className="card p-5 sm:p-6">
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-extrabold">Order {r.order_number}</h2>
              <span className="chip bg-graphite text-white dark:bg-white dark:text-graphite">{STATUS_LABEL[r.status]}</span>
            </div>
            <OrderTimeline status={r.status} history={r.history} />
          </div>
          <div className="card grid grid-cols-1 gap-4 p-5 text-sm sm:grid-cols-2 sm:p-6">
            <div><p className="text-muted">Placed</p><p className="font-semibold">{formatDate(r.created_at)}</p></div>
            <div><p className="text-muted">Delivery</p><p className="font-semibold">{DELIVERY[r.delivery_method].label}</p></div>
            <div><p className="text-muted">Payment</p><p className="font-semibold">{r.payment_method === "mpesa" ? "M-Pesa" : "Pay on delivery"} · {r.payment_status}</p></div>
            <div><p className="text-muted">Total</p><p className="font-semibold">{formatKES(r.total)}</p></div>
            <div className="sm:col-span-2"><p className="text-muted">Items</p><ul className="mt-1 space-y-0.5">{r.items.map((i, n) => <li key={n}>{i.quantity} × {i.name}</li>)}</ul></div>
          </div>
        </div>
      )}
    </>
  );
}
