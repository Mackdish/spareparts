import "server-only";
import { effectivePrice, getCatalogFor, invalidateCatalog } from "./catalog";
import { DELIVERY } from "./config";
import { demo } from "./demo-store";
import { DEMO_MODE } from "./env";
import { supabaseServer, supabaseService } from "./supabase/server";
import type { DeliveryMethod, Order, OrderStatus, PaymentMethod, Viewer } from "./types";

export interface CartLineInput { productId: string; quantity: number }

export interface Quote {
  lines: { productId: string; slug: string; name: string; part_number: string; image: string; unit_price: number; retail_price: number; quantity: number; line_total: number; stock: number; available: boolean }[];
  subtotal: number;
  discount: number;
  promo: { code: string; valid: boolean; message: string } | null;
  delivery_fee: number;
  total: number;
}

async function findPromo(code: string) {
  if (DEMO_MODE) return demo().promos.find((p) => p.code.toUpperCase() === code.toUpperCase()) ?? null;
  const sb = await supabaseServer();
  const { data } = await sb.rpc("check_promo", { p_code: code, p_subtotal: 0 });
  return data ? { code: data.code as string, kind: data.kind as "percent" | "fixed", value: Number(data.value), min_subtotal: Number(data.min_subtotal) } : null;
}

export async function quoteCart(viewer: Viewer, items: CartLineInput[], promoCode?: string, delivery?: DeliveryMethod): Promise<Quote> {
  const catalog = await getCatalogFor(viewer);
  const lines = items
    .map((i) => {
      const p = catalog.products.find((x) => x.id === i.productId);
      if (!p) return null;
      const qty = Math.max(1, Math.min(99, Math.floor(i.quantity)));
      const unit = effectivePrice(p);
      return { productId: p.id, slug: p.slug, name: p.name, part_number: p.part_number, image: p.images[0] ?? "/parts/oil-filter.svg", unit_price: unit, retail_price: p.price, quantity: qty, line_total: unit * qty, stock: p.stock_qty, available: p.stock_qty >= qty };
    })
    .filter((l): l is NonNullable<typeof l> => l !== null);
  const subtotal = lines.reduce((a, l) => a + l.line_total, 0);
  let discount = 0;
  let promo: Quote["promo"] = null;
  if (promoCode?.trim()) {
    const p = await findPromo(promoCode.trim());
    if (!p) promo = { code: promoCode.trim().toUpperCase(), valid: false, message: "This code isn't valid." };
    else if (subtotal < p.min_subtotal) promo = { code: p.code, valid: false, message: `Spend Ksh ${p.min_subtotal.toLocaleString("en-KE")} or more to use this code.` };
    else {
      discount = Math.min(subtotal, p.kind === "percent" ? Math.round((subtotal * p.value) / 100) : p.value);
      promo = { code: p.code, valid: true, message: p.kind === "percent" ? `${p.value}% off applied` : `Ksh ${p.value.toLocaleString("en-KE")} off applied` };
    }
  }
  const delivery_fee = delivery ? DELIVERY[delivery].fee : 0;
  return { lines, subtotal, discount, promo, delivery_fee, total: subtotal - discount + delivery_fee };
}

export interface PlaceOrderInput {
  customer_name: string;
  phone: string;
  email?: string;
  delivery_method: DeliveryMethod;
  county?: string;
  town?: string;
  landmark?: string;
  payment_method: PaymentMethod;
  promo_code?: string;
  notes?: string;
  items: CartLineInput[];
}

export async function placeOrder(viewer: Viewer, input: PlaceOrderInput): Promise<{ order_number: string; total: number; status: OrderStatus }> {
  if (!DEMO_MODE) {
    const sb = await supabaseServer();
    const { data, error } = await sb.rpc("place_order", {
      payload: { ...input, items: input.items.map((i) => ({ product_id: i.productId, quantity: i.quantity })) },
    });
    if (error) throw new Error(error.message);
    invalidateCatalog(); // stock changed
    return { order_number: data.order_number, total: Number(data.total), status: data.status };
  }

  // DEMO: mirror the rules in the place_order() SQL function
  if (input.payment_method === "cod" && !DELIVERY[input.delivery_method].nairobi) throw new Error("Pay on delivery is only available for Nairobi orders");
  const q = await quoteCart(viewer, input.items, input.promo_code, input.delivery_method);
  if (!q.lines.length) throw new Error("Cart is empty");
  const short = q.lines.find((l) => !l.available);
  if (short) throw new Error(`${short.name} has only ${short.stock} in stock`);
  const store = demo();
  for (const l of q.lines) {
    const p = store.catalog.products.find((p) => p.id === l.productId)!;
    p.stock_qty -= l.quantity;
    p.popularity += l.quantity;
  }
  const status: OrderStatus = input.payment_method === "mpesa" ? "awaiting_payment" : "received";
  const order: Order = {
    id: `demo-order-${store.seq}`, order_number: `CS${store.seq++}`, user_id: null,
    customer_name: input.customer_name, phone: input.phone, email: input.email || null,
    delivery_method: input.delivery_method, delivery_fee: q.delivery_fee, county: input.county || null, town: input.town || null, landmark: input.landmark || null,
    payment_method: input.payment_method, payment_status: "pending", status,
    subtotal: q.subtotal, discount: q.discount, total: q.total, promo_code: q.promo?.valid ? q.promo.code : null, notes: input.notes || null,
    created_at: new Date().toISOString(),
    items: q.lines.map((l) => ({ product_id: l.productId, name: l.name, part_number: l.part_number, unit_price: l.unit_price, quantity: l.quantity, line_total: l.line_total })),
    history: [{ status, at: new Date().toISOString() }],
  };
  store.orders.unshift(order);
  return { order_number: order.order_number, total: order.total, status };
}

export interface TrackResult {
  order_number: string;
  status: OrderStatus;
  payment_status: string;
  payment_method: PaymentMethod;
  delivery_method: DeliveryMethod;
  total: number;
  created_at: string;
  customer_name: string;
  items: { name: string; quantity: number }[];
  history: { status: OrderStatus; at: string }[];
}

const last9 = (s: string) => s.replace(/\D/g, "").slice(-9);

export async function trackOrder(orderNumber: string, phone: string): Promise<TrackResult | null> {
  if (DEMO_MODE) {
    const o = demo().orders.find((o) => o.order_number.toUpperCase() === orderNumber.trim().toUpperCase() && last9(o.phone) === last9(phone));
    if (!o) return null;
    return { ...o, customer_name: o.customer_name.split(" ")[0], items: o.items.map((i) => ({ name: i.name, quantity: i.quantity })) };
  }
  const sb = await supabaseServer();
  const { data } = await sb.rpc("track_order", { p_order_number: orderNumber, p_phone: phone });
  return data ? ({ ...data, total: Number(data.total) } as TrackResult) : null;
}

/** Fire-and-forget admin notification through the notify-admin edge function. */
export async function notifyAdmin(type: string, subject: string, lines: string[]) {
  if (DEMO_MODE || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.log(`[notify-admin] ${type}: ${subject}\n  ${lines.join("\n  ")}`);
    return;
  }
  try {
    await supabaseService().functions.invoke("notify-admin", { body: { type, subject, lines } });
  } catch (e) {
    console.error("notify-admin failed", e);
  }
}
