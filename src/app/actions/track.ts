"use server";
import { trackOrder, type TrackResult } from "@/lib/orders";

export type TrackState = { result?: TrackResult; error?: string; order?: string };

export async function trackAction(_: TrackState, fd: FormData): Promise<TrackState> {
  const order = String(fd.get("order") ?? "").trim().slice(0, 20);
  const phone = String(fd.get("phone") ?? "").trim().slice(0, 20);
  if (!order || phone.replace(/\D/g, "").length < 9) return { error: "Enter your order number and the phone number used at checkout.", order };
  const result = await trackOrder(order, phone);
  if (!result) return { error: "We couldn't find an order with those details. Check the order number (e.g. CS10023) and phone.", order };
  return { result, order };
}
