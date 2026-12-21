"use server";
import { demo } from "@/lib/demo-store";
import { DEMO_MODE } from "@/lib/env";
import { normalizeKenyanPhone } from "@/lib/format";
import { notifyAdmin } from "@/lib/orders";
import { supabaseServer } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";

export type FormState = { ok?: boolean; error?: string; ref?: string };

const str = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

export async function partRequestAction(_: FormState, fd: FormData): Promise<FormState> {
  const make = str(fd, "make", 40), model = str(fd, "model", 60), description = str(fd, "description", 1000), name = str(fd, "name", 80);
  const yearRaw = str(fd, "year", 4);
  const year = /^\d{4}$/.test(yearRaw) ? +yearRaw : null;
  const chassis = str(fd, "chassis", 40).toUpperCase();
  const phone = normalizeKenyanPhone(str(fd, "phone", 20));
  const email = str(fd, "email", 120);
  if (!make || !model) return { error: "Please tell us the vehicle make and model." };
  if (description.length < 3) return { error: "Please describe the part you need." };
  if (!name) return { error: "Please enter your name." };
  if (!phone) return { error: "Enter a valid Kenyan phone number (07XX, 01XX or +254)." };

  const photo = fd.get("photo");
  const file = photo instanceof File && photo.size > 0 ? photo : null;
  if (file && (!IMAGE_TYPES.includes(file.type) || file.size > 5 * 1024 * 1024)) return { error: "Photo must be a JPG, PNG, WEBP or HEIC image under 5 MB." };

  const viewer = await getViewer();
  let ref = "";
  if (DEMO_MODE) {
    const id = `demo-req-${Date.now()}`;
    const photo_url = file ? `data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}` : null;
    demo().requests.unshift({ id, make, model, year, chassis_number: chassis || null, description, photo_path: null, photo_url, name, phone, email: email || null, status: "new", quoted_price: null, admin_notes: null, created_at: new Date().toISOString() });
    ref = id.slice(-6).toUpperCase();
  } else {
    // Guest-insert RLS policies allow this with the visitor's own session – no service-role key needed.
    const sb = await supabaseServer();
    const id = crypto.randomUUID();
    let photo_path: string | null = null;
    if (file) {
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5);
      photo_path = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${ext}`;
      const up = await sb.storage.from("part-request-photos").upload(photo_path, file, { contentType: file.type });
      if (up.error) return { error: "Could not upload the photo. Please try again or send it on WhatsApp." };
    }
    const { error } = await sb.from("part_requests").insert({ id, user_id: viewer.userId, make, model, year, chassis_number: chassis || null, description, photo_path, name, phone, email: email || null });
    if (error) return { error: "Could not submit your request. Please try again." };
    ref = id.slice(0, 6).toUpperCase();
  }
  await notifyAdmin("part_request", `Part request: ${make} ${model} ${year ?? ""}`, [`Part: ${description}`, `Chassis: ${chassis || "–"}`, `From: ${name} (${phone})`, file ? "Photo attached" : "No photo"]);
  return { ok: true, ref };
}

export async function tradeApplicationAction(_: FormState, fd: FormData): Promise<FormState> {
  const business_name = str(fd, "business_name", 120), contact_name = str(fd, "contact_name", 80), location = str(fd, "location", 120);
  const phone = normalizeKenyanPhone(str(fd, "phone", 20));
  const email = str(fd, "email", 120);
  if (!business_name || !contact_name || !location) return { error: "Please fill in your business name, contact name and location." };
  if (!phone) return { error: "Enter a valid Kenyan phone number." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." };
  const row = {
    business_name, contact_name, phone, email: email || null, location,
    kra_pin: str(fd, "kra_pin", 20).toUpperCase() || null, business_type: str(fd, "business_type", 40) || null,
    monthly_volume: str(fd, "monthly_volume", 40) || null, notes: str(fd, "notes", 1000) || null,
  };
  const viewer = await getViewer();
  if (DEMO_MODE) {
    demo().tradeApps.unshift({ id: `demo-trade-${Date.now()}`, user_id: null, status: "pending", created_at: new Date().toISOString(), ...row });
  } else {
    const { error } = await (await supabaseServer()).from("trade_applications").insert({ ...row, user_id: viewer.userId });
    if (error) return { error: "Could not submit your application. Please try again." };
  }
  await notifyAdmin("trade_application", `Trade application: ${business_name}`, [`Contact: ${contact_name} (${phone})`, `Location: ${location}`, `Type: ${row.business_type ?? "–"}`, `Volume: ${row.monthly_volume ?? "–"}`]);
  return { ok: true };
}
