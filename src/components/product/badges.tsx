import { AlertTriangle, BadgeCheck, CheckCircle2, Globe2 } from "lucide-react";
import { GRADE_LABEL } from "@/lib/config";
import type { FitStatus } from "@/lib/garage";
import type { GarageVehicle, Grade } from "@/lib/types";

export function GradeBadge({ grade, className = "" }: { grade: Grade; className?: string }) {
  const styles = {
    genuine: "bg-graphite text-white dark:bg-white dark:text-graphite",
    oem: "bg-white text-graphite ring-1 ring-graphite/15 dark:bg-elevated dark:text-fg dark:ring-line",
    budget: "bg-surface text-muted ring-1 ring-line",
  }[grade];
  return (
    <span className={`chip ${styles} ${className}`}>
      {grade === "genuine" && <BadgeCheck className="size-3.5 text-brand" />}
      {GRADE_LABEL[grade]}
    </span>
  );
}

export function StockBadge({ qty, threshold = 5 }: { qty: number; threshold?: number }) {
  if (qty <= 0) return <span className="chip bg-surface text-muted ring-1 ring-line">Out of stock</span>;
  if (qty <= threshold) return <span className="chip bg-sun/25 text-[#7a5a00] dark:text-sun">Only {qty} left</span>;
  return <span className="chip bg-sun text-graphite">In stock</span>;
}

export function FitBadge({ status, garage, size = "sm" }: { status: FitStatus; garage: GarageVehicle | null; size?: "sm" | "lg" }) {
  if (status === "none" || !garage) return null;
  const label = `${garage.make} ${garage.model} ${garage.year}`;
  const big = size === "lg";
  if (status === "fits")
    return (
      <p className={`flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400 ${big ? "rounded-[12px] bg-emerald-50 px-3 py-2.5 text-sm dark:bg-emerald-500/10" : "text-xs"}`}>
        <CheckCircle2 className={big ? "size-5" : "size-3.5"} /> Fits your {label}
      </p>
    );
  if (status === "universal")
    return (
      <p className={`flex items-center gap-1.5 font-semibold text-sky-700 dark:text-sky-400 ${big ? "rounded-[12px] bg-sky-50 px-3 py-2.5 text-sm dark:bg-sky-500/10" : "text-xs"}`}>
        <Globe2 className={big ? "size-5" : "size-3.5"} /> Universal fit – check specs
      </p>
    );
  return (
    <p className={`flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400 ${big ? "rounded-[12px] bg-amber-50 px-3 py-2.5 text-sm dark:bg-amber-500/10" : "text-xs"}`}>
      <AlertTriangle className={big ? "size-5" : "size-3.5"} /> May not fit your {label}
    </p>
  );
}
