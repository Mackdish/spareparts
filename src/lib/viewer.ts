import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { DEMO_MODE } from "./env";
import { supabaseServer } from "./supabase/server";
import type { Profile, Viewer } from "./types";

/** Who is looking at the page: guest, customer, trade or admin. */
export const getViewer = cache(async (): Promise<Viewer> => {
  if (DEMO_MODE) {
    const role = (await cookies()).get("cs_demo_role")?.value;
    return { userId: null, profile: null, isTrade: role === "trade", isAdmin: true, demo: true };
  }
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user) return { userId: null, profile: null, isTrade: false, isAdmin: false, demo: false };
  const { data: profile } = await sb.from("profiles").select("*").eq("id", data.user.id).single<Profile>();
  const role = profile?.role ?? "customer";
  return { userId: data.user.id, profile: profile ?? null, isTrade: role === "trade" || role === "admin", isAdmin: role === "admin", demo: false };
});

export async function requireAdmin() {
  const v = await getViewer();
  if (!v.isAdmin) throw new Error("Not authorised");
  return v;
}
