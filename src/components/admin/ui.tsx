import { STATUS_LABEL } from "@/lib/config";

export function PageTitle({ title, sub, actions }: { title: string; sub?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-black sm:text-3xl">{title}</h1>{sub && <p className="mt-1 text-sm text-muted">{sub}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

const STATUS_STYLE: Record<string, string> = {
  awaiting_payment: "bg-sun/30 text-[#6b4f00] dark:text-sun",
  received: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
  confirmed: "bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300",
  packed: "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300",
  dispatched: "bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300",
  delivered: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  cancelled: "bg-neutral-200 text-neutral-600 dark:bg-white/10 dark:text-white/60",
  new: "bg-brand/10 text-brand", quoted: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300", won: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300", lost: "bg-neutral-200 text-neutral-600 dark:bg-white/10 dark:text-white/60",
  pending: "bg-sun/30 text-[#6b4f00] dark:text-sun", approved: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300", rejected: "bg-neutral-200 text-neutral-600",
};

export function StatusPill({ status }: { status: string }) {
  return <span className={`chip whitespace-nowrap ${STATUS_STYLE[status] ?? "bg-surface"}`}>{STATUS_LABEL[status] ?? status[0].toUpperCase() + status.slice(1)}</span>;
}

export function Panel({ title, action, children, className = "" }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-[12px] border border-line bg-elevated ${className}`}>
      {title && <div className="flex items-center justify-between border-b border-line px-5 py-3.5"><h2 className="font-bold">{title}</h2>{action}</div>}
      {children}
    </section>
  );
}
