"use client";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, useTransition } from "react";
import { GARAGE_COOKIE } from "@/lib/garage";
import type { GarageVehicle, Vehicle } from "@/lib/types";
import { saveVehicleAction } from "@/app/actions/garage";

interface GarageCtx {
  vehicles: Vehicle[];
  garage: GarageVehicle | null;
  saved: GarageVehicle[];
  pending: boolean;
  open: boolean;
  setOpen: (o: boolean) => void;
  select: (g: GarageVehicle) => void;
  clear: () => void;
  removeSaved: (g: GarageVehicle) => void;
}

const Ctx = createContext<GarageCtx | null>(null);
const LIST_KEY = "cs_garage_list";

function writeCookie(g: GarageVehicle | null) {
  const v = g ? encodeURIComponent(JSON.stringify(g)) : "";
  document.cookie = `${GARAGE_COOKIE}=${v}; path=/; max-age=${g ? 60 * 60 * 24 * 365 : 0}; samesite=lax`;
}

export function GarageProvider({ vehicles, initial, children }: { vehicles: Vehicle[]; initial: GarageVehicle | null; children: React.ReactNode }) {
  const router = useRouter();
  const [garage, setGarage] = useState(initial);
  const [saved, setSaved] = useState<GarageVehicle[]>([]);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => setGarage(initial), [initial]);
  useEffect(() => { try { setSaved(JSON.parse(localStorage.getItem(LIST_KEY) || "[]")); } catch {} }, []);

  const persistList = (list: GarageVehicle[]) => { setSaved(list); localStorage.setItem(LIST_KEY, JSON.stringify(list)); };

  const select = useCallback((g: GarageVehicle) => {
    writeCookie(g);
    setGarage(g);
    setSaved((prev) => {
      const list = [g, ...prev.filter((s) => !(s.vehicleId === g.vehicleId && s.year === g.year))].slice(0, 6);
      localStorage.setItem(LIST_KEY, JSON.stringify(list));
      return list;
    });
    saveVehicleAction(g.vehicleId, g.year).catch(() => {});
    start(() => router.refresh());
  }, [router]);

  const clear = useCallback(() => { writeCookie(null); setGarage(null); start(() => router.refresh()); }, [router]);
  const removeSaved = useCallback((g: GarageVehicle) => persistList(saved.filter((s) => !(s.vehicleId === g.vehicleId && s.year === g.year))), [saved]);

  return <Ctx.Provider value={{ vehicles, garage, saved, pending, open, setOpen, select, clear, removeSaved }}>{children}</Ctx.Provider>;
}

export function useGarage() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useGarage outside GarageProvider");
  return c;
}
