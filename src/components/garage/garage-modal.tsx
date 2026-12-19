"use client";
import { useEffect } from "react";
import { Car, Check, Trash2, X } from "lucide-react";
import { useGarage } from "./garage-context";
import { VehicleSelector } from "./vehicle-selector";

export function GarageModal() {
  const { open, setOpen, garage, saved, select, clear, removeSaved } = useGarage();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, setOpen]);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="My Garage">
      <button aria-label="Close" className="absolute inset-0 animate-fade-in bg-black/55 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
      <div className="relative max-h-[92vh] w-full max-w-lg animate-fade-up overflow-y-auto rounded-t-[20px] bg-bg p-5 shadow-2xl sm:rounded-[16px] sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">My Garage</p>
            <h2 className="mt-1 text-2xl font-extrabold">Shop parts that fit</h2>
            <p className="mt-1 text-sm text-muted">Select your vehicle and we&apos;ll only show compatible parts.</p>
          </div>
          <button onClick={() => setOpen(false)} aria-label="Close" className="rounded-full p-2 hover:bg-surface"><X className="size-5" /></button>
        </div>

        {garage && (
          <div className="mb-4 flex items-center gap-3 rounded-[12px] border border-brand/30 bg-brand-50 p-3 dark:bg-brand/10">
            <span className="grid size-10 place-items-center rounded-full bg-brand text-white"><Car className="size-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-brand">Shopping for</p>
              <p className="truncate font-bold">{garage.make} {garage.model} {garage.year}</p>
              <p className="text-xs text-muted">{garage.engine} · {garage.chassis}</p>
            </div>
            <button onClick={clear} className="text-sm font-semibold text-muted underline-offset-2 hover:underline">Clear</button>
          </div>
        )}

        <VehicleSelector layout="stack" onDone={() => setOpen(false)} />

        {saved.length > 0 && (
          <div className="mt-6">
            <p className="mb-2 text-sm font-bold">Saved vehicles</p>
            <ul className="divide-y divide-line rounded-[12px] border border-line">
              {saved.map((s) => {
                const active = garage?.vehicleId === s.vehicleId && garage?.year === s.year;
                return (
                  <li key={s.vehicleId + s.year} className="flex items-center gap-3 p-3">
                    <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => { select(s); setOpen(false); }}>
                      <span className={`grid size-8 place-items-center rounded-full ${active ? "bg-brand text-white" : "bg-surface text-muted"}`}>{active ? <Check className="size-4" /> : <Car className="size-4" />}</span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{s.make} {s.model} {s.year}</span>
                        <span className="block text-xs text-muted">{s.engine} · {s.chassis}</span>
                      </span>
                    </button>
                    <button aria-label="Remove" onClick={() => removeSaved(s)} className="p-2 text-muted hover:text-brand"><Trash2 className="size-4" /></button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
