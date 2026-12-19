"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Car, CheckCircle2 } from "lucide-react";
import { useGarage } from "@/components/garage/garage-context";
import type { GarageVehicle } from "@/lib/types";

export function GarageCta({ garage, fitOnly }: { garage: GarageVehicle | null; fitOnly: boolean }) {
  const { setOpen } = useGarage();
  const sp = useSearchParams();
  const path = usePathname();
  const toggled = new URLSearchParams(sp);
  if (fitOnly) toggled.delete("fit"); else toggled.set("fit", "1");

  if (!garage)
    return (
      <button onClick={() => setOpen(true)} className="mb-6 flex w-full items-center gap-3 rounded-[12px] border border-dashed border-fg/25 bg-surface p-3.5 text-left transition hover:border-brand sm:p-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand text-white"><Car className="size-5" /></span>
        <span className="flex-1"><b className="block text-sm">Which vehicle are you shopping for?</b><span className="text-xs text-muted">Add it to My Garage and we&apos;ll show only parts that fit.</span></span>
        <span className="btn-dark btn-sm hidden sm:inline-flex">Add vehicle</span>
      </button>
    );
  return (
    <div className="mb-6 flex flex-col gap-3 rounded-[12px] border border-emerald-600/25 bg-emerald-50 p-3.5 dark:bg-emerald-500/10 sm:flex-row sm:items-center sm:p-4">
      <p className="flex flex-1 items-start gap-2 text-sm"><CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" /><span className="flex-1">Shopping for <b>{garage.make} {garage.model} {garage.year}</b> <span className="text-muted">({garage.engine} · {garage.chassis})</span></span></p>
      <div className="flex gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">
        <Link replace scroll={false} href={`${path}?${toggled}`} className={`btn-sm btn ${fitOnly ? "bg-emerald-600 text-white" : "border border-emerald-600/40 bg-white text-emerald-800 dark:bg-transparent dark:text-emerald-300"}`}>{fitOnly ? "✓ Showing fits only" : "Show only fits"}</Link>
        <button onClick={() => setOpen(true)} className="btn-sm btn border border-line bg-elevated">Change</button>
      </div>
    </div>
  );
}
