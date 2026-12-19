"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { slugify } from "@/lib/format";
import { yearsFor } from "@/lib/garage";
import { useGarage } from "./garage-context";

function Select({ label, value, onChange, disabled, children, step }: { label: string; value: string; onChange: (v: string) => void; disabled?: boolean; children: React.ReactNode; step: number }) {
  return (
    <label className={`relative block ${disabled ? "opacity-55" : ""}`}>
      <span className="pointer-events-none absolute left-4 top-2 text-[10px] font-bold uppercase tracking-wider text-muted">
        <span className="text-brand">{step}</span> · {label}
      </span>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="h-14 w-full appearance-none rounded-[12px] border border-line bg-elevated pl-4 pr-10 pt-4 text-[15px] font-semibold text-fg outline-none transition focus:border-brand focus:ring-4 focus:ring-[var(--ring)] disabled:cursor-not-allowed"
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
    </label>
  );
}

export function VehicleSelector({ layout = "grid", navigate = true, onDone }: { layout?: "grid" | "stack"; navigate?: boolean; onDone?: () => void }) {
  const { vehicles, garage, select, pending } = useGarage();
  const router = useRouter();
  const [make, setMake] = useState(garage?.make ?? "");
  const [model, setModel] = useState(garage?.model ?? "");
  const [year, setYear] = useState(garage ? String(garage.year) : "");
  const [vehicleId, setVehicleId] = useState(garage?.vehicleId ?? "");

  const makes = useMemo(() => [...new Set(vehicles.map((v) => v.make))].sort(), [vehicles]);
  const models = useMemo(() => [...new Set(vehicles.filter((v) => v.make === make).map((v) => v.model))].sort(), [vehicles, make]);
  const years = useMemo(() => (make && model ? yearsFor(vehicles, make, model) : []), [vehicles, make, model]);
  const engines = useMemo(
    () => vehicles.filter((v) => v.make === make && v.model === model && year && +year >= v.year_from && +year <= v.year_to),
    [vehicles, make, model, year],
  );

  const pickYear = (y: string) => {
    setYear(y);
    const opts = vehicles.filter((v) => v.make === make && v.model === model && +y >= v.year_from && +y <= v.year_to);
    setVehicleId(opts.length === 1 ? opts[0].id : "");
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = vehicles.find((x) => x.id === vehicleId);
    if (!v) return;
    select({ vehicleId: v.id, make: v.make, model: v.model, year: +year, engine: v.engine, chassis: v.chassis_code });
    onDone?.();
    if (navigate) router.push(`/parts/${slugify(v.make)}/${slugify(v.model)}`);
  };

  return (
    <form onSubmit={submit} className={layout === "grid" ? "grid gap-2.5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_.8fr_1.3fr_auto]" : "grid gap-2.5"}>
      <Select step={1} label="Make" value={make} onChange={(v) => { setMake(v); setModel(""); setYear(""); setVehicleId(""); }}>
        <option value="">Select make</option>
        {makes.map((m) => <option key={m}>{m}</option>)}
      </Select>
      <Select step={2} label="Model" value={model} disabled={!make} onChange={(v) => { setModel(v); setYear(""); setVehicleId(""); }}>
        <option value="">Select model</option>
        {models.map((m) => <option key={m}>{m}</option>)}
      </Select>
      <Select step={3} label="Year" value={year} disabled={!model} onChange={pickYear}>
        <option value="">Year</option>
        {years.map((y) => <option key={y}>{y}</option>)}
      </Select>
      <Select step={4} label="Engine" value={vehicleId} disabled={!year} onChange={setVehicleId}>
        <option value="">Select engine</option>
        {engines.map((v) => <option key={v.id} value={v.id}>{v.engine} ({v.chassis_code})</option>)}
      </Select>
      <button type="submit" disabled={!vehicleId || pending} className="btn-primary h-14 px-6">
        <Search className="size-4" /> Find parts
      </button>
    </form>
  );
}
