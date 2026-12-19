import { Check, CircleDashed, PackageCheck, Truck, XCircle } from "lucide-react";
import { ORDER_STEPS, STATUS_LABEL } from "@/lib/config";
import { formatDateTime } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

export function OrderTimeline({ status, history }: { status: OrderStatus; history: { status: string; at: string }[] }) {
  if (status === "cancelled")
    return <p className="flex items-center gap-2 rounded-[12px] bg-surface p-4 font-semibold text-muted"><XCircle className="size-5 text-brand" /> This order was cancelled.</p>;
  const idx = ORDER_STEPS.indexOf(status as (typeof ORDER_STEPS)[number]);
  const at = (s: string) => history.find((h) => h.status === s)?.at;
  return (
    <div>
      {status === "awaiting_payment" && (
        <p className="mb-5 flex items-center gap-2 rounded-[12px] bg-sun/25 p-3 text-sm font-semibold text-[#6b4f00] dark:text-sun"><CircleDashed className="size-4" /> Awaiting payment – we&apos;ll confirm your order as soon as M-Pesa payment is received.</p>
      )}
      <ol className="relative grid grid-cols-1 gap-0 sm:grid-cols-5">
        {ORDER_STEPS.map((s, i) => {
          const done = i <= idx;
          const current = i === idx;
          const Icon = s === "dispatched" ? Truck : s === "delivered" ? PackageCheck : Check;
          return (
            <li key={s} className="relative flex gap-3 pb-6 sm:flex-col sm:items-center sm:pb-0 sm:text-center">
              {i < ORDER_STEPS.length - 1 && (
                <span aria-hidden className={`absolute left-[15px] top-8 h-[calc(100%-24px)] w-0.5 sm:left-[calc(50%+18px)] sm:top-[15px] sm:h-0.5 sm:w-[calc(100%-36px)] ${i < idx ? "bg-brand" : "bg-line"}`} />
              )}
              <span className={`relative z-10 grid size-8 shrink-0 place-items-center rounded-full border-2 transition ${done ? "border-brand bg-brand text-white" : "border-line bg-bg text-muted"} ${current ? "ring-4 ring-brand/20" : ""}`}>
                {done ? <Icon className="size-4" /> : <span className="size-2 rounded-full bg-line" />}
              </span>
              <span className="sm:mt-2">
                <span className={`block text-sm font-bold ${done ? "" : "text-muted"}`}>{STATUS_LABEL[s]}</span>
                {at(s) && <span className="block text-xs text-muted">{formatDateTime(at(s)!)}</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
