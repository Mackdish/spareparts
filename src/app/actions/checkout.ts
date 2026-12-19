"use server";
import { cookies } from "next/headers";
import { DELIVERY } from "@/lib/config";
import { formatKES, normalizeKenyanPhone } from "@/lib/format";
import { notifyAdmin, placeOrder } from "@/lib/orders";
import { requestStkPush } from "@/lib/payments/mpesa";
import type { DeliveryMethod, PaymentMethod } from "@/lib/types";
import { getViewer } from "@/lib/viewer";

export interface CheckoutInput {
  name: string; phone: string; email?: string;
  delivery: DeliveryMethod; county?: string; town?: string; landmark?: string;
  payment: PaymentMethod; promo?: string; notes?: string;
  items: { productId: string; quantity: number }[];
}

export type CheckoutResult =
  | { ok: true; orderNumber: string; stk: "sent" | "not_configured" | "error" }
  | { ok: false; error: string; field?: string };

export async function checkoutAction(input: CheckoutInput): Promise<CheckoutResult> {
  const name = (input.name ?? "").trim().slice(0, 80);
  if (name.length < 2) return { ok: false, error: "Please enter your name", field: "name" };
  const phone = normalizeKenyanPhone(input.phone ?? "");
  if (!phone) return { ok: false, error: "Enter a valid Kenyan phone number (07XX, 01XX or +254)", field: "phone" };
  const email = (input.email ?? "").trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Enter a valid email or leave it blank", field: "email" };
  if (!(input.delivery in DELIVERY)) return { ok: false, error: "Choose a delivery method", field: "delivery" };
  if (input.delivery !== "pickup") {
    if (!input.county) return { ok: false, error: "Select your county", field: "county" };
    if (!input.town?.trim()) return { ok: false, error: "Enter your town or estate", field: "town" };
  }
  if (input.payment !== "mpesa" && input.payment !== "cod") return { ok: false, error: "Choose a payment method", field: "payment" };
  if (input.payment === "cod" && !DELIVERY[input.delivery].nairobi) return { ok: false, error: "Pay on delivery is only available for Nairobi orders", field: "payment" };
  if (!Array.isArray(input.items) || !input.items.length) return { ok: false, error: "Your cart is empty" };

  const viewer = await getViewer();
  try {
    const order = await placeOrder(viewer, {
      customer_name: name, phone, email: email || undefined,
      delivery_method: input.delivery, county: input.county?.slice(0, 40), town: input.town?.trim().slice(0, 80), landmark: input.landmark?.trim().slice(0, 160),
      payment_method: input.payment, promo_code: input.promo?.trim().slice(0, 30), notes: input.notes?.trim().slice(0, 500),
      items: input.items.slice(0, 50).map((i) => ({ productId: String(i.productId), quantity: Math.max(1, Math.min(99, Math.floor(Number(i.quantity) || 1))) })),
    });

    let stk: "sent" | "not_configured" | "error" = "not_configured";
    if (input.payment === "mpesa") stk = (await requestStkPush(order.order_number, phone)).status;

    // Lets the confirmation page show this order without putting the phone number in the URL.
    (await cookies()).set("cs_last_order", `${order.order_number}|${phone}`, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7, secure: process.env.NODE_ENV === "production" });

    notifyAdmin("order", `New order ${order.order_number} – ${formatKES(order.total)}`, [
      `Customer: ${name} (${phone})`, `Delivery: ${DELIVERY[input.delivery].label}${input.town ? `, ${input.town}, ${input.county}` : ""}`, `Payment: ${input.payment === "mpesa" ? "M-Pesa" : "Pay on delivery"}`,
    ]);
    return { ok: true, orderNumber: order.order_number, stk };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not place your order. Please try again." };
  }
}
