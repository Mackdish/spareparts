"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { DEMO_MODE } from "@/lib/env";
import { normalizeKenyanPhone } from "@/lib/format";
import { supabaseServer } from "@/lib/supabase/server";

async function user() {
  if (DEMO_MODE) throw new Error("Accounts need Supabase");
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user) redirect("/account/login");
  return { sb, id: data.user.id };
}

export async function updateProfileAction(fd: FormData) {
  const { sb, id } = await user();
  const phone = normalizeKenyanPhone(String(fd.get("phone") ?? "")) ?? null;
  await sb.from("profiles").update({ full_name: String(fd.get("full_name") ?? "").slice(0, 80), phone, business_name: String(fd.get("business_name") ?? "").slice(0, 120) || null }).eq("id", id);
  revalidatePath("/account");
}

export async function addAddressAction(fd: FormData) {
  const { sb, id } = await user();
  const county = String(fd.get("county") ?? ""), town = String(fd.get("town") ?? "").trim();
  if (!county || !town) return;
  await sb.from("addresses").insert({ user_id: id, label: String(fd.get("label") || "Home").slice(0, 30), county, town: town.slice(0, 80), landmark: String(fd.get("landmark") ?? "").slice(0, 160) || null });
  revalidatePath("/account");
}

export async function deleteAddressAction(fd: FormData) {
  const { sb } = await user();
  await sb.from("addresses").delete().eq("id", String(fd.get("id")));
  revalidatePath("/account");
}

export async function deleteSavedVehicleAction(fd: FormData) {
  const { sb } = await user();
  await sb.from("saved_vehicles").delete().eq("id", String(fd.get("id")));
  revalidatePath("/account");
}

export async function signOutAction() {
  const { sb } = await user();
  await sb.auth.signOut();
  redirect("/");
}
