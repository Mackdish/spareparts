import type { GarageVehicle, Product, Vehicle } from "./types";

export const GARAGE_COOKIE = "cs_garage";

export function parseGarage(raw: string | undefined | null): GarageVehicle | null {
  if (!raw) return null;
  try {
    const g = JSON.parse(decodeURIComponent(raw));
    if (g && typeof g.vehicleId === "string" && typeof g.year === "number") return g as GarageVehicle;
  } catch {}
  return null;
}

export type FitStatus = "fits" | "universal" | "nofit" | "none";

export function fitStatus(p: Pick<Product, "universal" | "fitment">, garage: GarageVehicle | null): FitStatus {
  if (!garage) return "none";
  if (p.fitment.includes(garage.vehicleId)) return "fits";
  if (p.universal) return "universal";
  return "nofit";
}

/** Years list for a make/model across all generations. */
export function yearsFor(vehicles: Vehicle[], make: string, model: string) {
  const ys = new Set<number>();
  vehicles.filter((v) => v.make === make && v.model === model).forEach((v) => { for (let y = v.year_from; y <= v.year_to; y++) ys.add(y); });
  return [...ys].sort((a, b) => b - a);
}
