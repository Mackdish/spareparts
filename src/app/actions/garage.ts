"use server";
import { DEMO_MODE } from "@/lib/env";
import { supabaseServer } from "@/lib/supabase/server";

/** Saves a selected vehicle to the signed-in customer's account (no-op for guests / demo). */
export async function saveVehicleAction(vehicleId: string, year: number) {
  if (DEMO_MODE) return;
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user) return;
  await sb.from("saved_vehicles").upsert({ user_id: data.user.id, vehicle_id: vehicleId, year }, { onConflict: "user_id,vehicle_id,year" });
}
