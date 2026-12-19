"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { DEMO_MODE } from "@/lib/env";

/** Demo only: preview the store as a trade customer. */
export async function toggleDemoTrade() {
  if (!DEMO_MODE) return;
  const c = await cookies();
  if (c.get("cs_demo_role")?.value === "trade") c.delete("cs_demo_role");
  else c.set("cs_demo_role", "trade", { path: "/", sameSite: "lax", httpOnly: true });
  revalidatePath("/", "layout");
}
