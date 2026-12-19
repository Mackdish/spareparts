"use client";
import { Car } from "lucide-react";
import { useGarage } from "@/components/garage/garage-context";

export function ChangeVehicleButton({ hasGarage }: { hasGarage: boolean }) {
  const { setOpen } = useGarage();
  return (
    <button onClick={() => setOpen(true)} className="flex items-center gap-1.5 text-sm font-semibold text-muted underline-offset-4 hover:text-fg hover:underline">
      <Car className="size-4" /> {hasGarage ? "Check another vehicle" : "Check if this fits your vehicle"}
    </button>
  );
}
