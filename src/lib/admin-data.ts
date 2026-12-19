import "server-only";
import { getCatalog, invalidateCatalog } from "./catalog";
import { demo } from "./demo-store";
import { DEMO_MODE } from "./env";
import { supabaseServer } from "./supabase/server";
import type { Order, OrderStatus, PartRequest, Product, Profile, RequestStatus, TradeApplication, Vehicle } from "./types";

/*
 * Admin data access. Every function here must only be called after requireAdmin().
 * With Supabase, writes use the admin's own session so RLS (is_admin()) is enforced
 * by the database as well.
 */

const num = (v: unknown) => (v == null ? 0 : Number(v));

function nairobiDayStart(daysAgo = 0) {
  const now = new Date(Date.now() + 3 * 3600_000); // UTC+3
  now.setUTCHours(0, 0, 0, 0);
  return new Date(now.getTime() - 3 * 3600_000 - daysAgo * 86400_000);
}

// ---------------------------------------------------------------- overview
export async function getOverview() {
  const today = nairobiDayStart();
  const week = nairobiDayStart(6);
  if (DEMO_MODE) {
    const s = demo();
    const live = s.orders.filter((o) => o.status !== "cancelled");
    const todays = live.filter((o) => new Date(o.created_at) >= today);
    const tally = new Map<string, { name: string; part_number: string; qty: number; revenue: number }>();
    live.forEach((o) => o.items.forEach((i) => { const t = tally.get(i.part_number) ?? { name: i.name, part_number: i.part_number, qty: 0, revenue: 0 }; t.qty += i.quantity; t.revenue += i.line_total; tally.set(i.part_number, t); }));
    return {
      todaySales: todays.reduce((a, o) => a + o.total, 0),
      todayOrders: todays.length,
      weekOrders: live.filter((o) => new Date(o.created_at) >= week).length,
      awaiting: s.orders.filter((o) => o.status === "awaiting_payment").length,
      toFulfil: s.orders.filter((o) => ["received", "confirmed", "packed"].includes(o.status)).length,
      newRequests: s.requests.filter((r) => r.status === "new").length,
      pendingTrade: s.tradeApps.filter((t) => t.status === "pending").length,
      top: [...tally.values()].sort((a, b) => b.qty - a.qty).slice(0, 5),
      lowStock: s.catalog.products.filter((p) => p.stock_qty <= p.low_stock_threshold).sort((a, b) => a.stock_qty - b.stock_qty).map((p) => ({ id: p.id, name: p.name, part_number: p.part_number, stock_qty: p.stock_qty, low_stock_threshold: p.low_stock_threshold })),
      recent: [...s.orders].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 6),
      daily: Array.from({ length: 7 }, (_, i) => { const from = nairobiDayStart(6 - i), to = nairobiDayStart(5 - i); return { day: from.toISOString(), total: live.filter((o) => { const d = new Date(o.created_at); return d >= from && d < to; }).reduce((a, o) => a + o.total, 0) }; }),
    };
  }
  const sb = await supabaseServer();
  const [weekOrders, awaiting, toFulfil, reqs, trade, top, products, recent] = await Promise.all([
    sb.from("orders").select("total, status, created_at").gte("created_at", week.toISOString()).neq("status", "cancelled"),
    sb.from("orders").select("id", { count: "exact", head: true }).eq("status", "awaiting_payment"),
    sb.from("orders").select("id", { count: "exact", head: true }).in("status", ["received", "confirmed", "packed"]),
    sb.from("part_requests").select("id", { count: "exact", head: true }).eq("status", "new"),
    sb.from("trade_applications").select("id", { count: "exact", head: true }).eq("status", "pending"),
    sb.rpc("top_selling", { days: 30, lim: 5 }),
    sb.from("products").select("id, name, part_number, stock_qty, low_stock_threshold").eq("is_active", true),
    listOrders(undefined, 6),
  ]);
  const w = (weekOrders.data ?? []).map((o) => ({ ...o, total: num(o.total) }));
  const todays = w.filter((o) => new Date(o.created_at) >= today);
  return {
    todaySales: todays.reduce((a, o) => a + o.total, 0),
    todayOrders: todays.length,
    weekOrders: w.length,
    awaiting: awaiting.count ?? 0,
    toFulfil: toFulfil.count ?? 0,
    newRequests: reqs.count ?? 0,
    pendingTrade: trade.count ?? 0,
    top: ((top.data ?? []) as { name: string; part_number: string; qty: number; revenue: number }[]).map((t) => ({ ...t, qty: num(t.qty), revenue: num(t.revenue) })),
    lowStock: (products.data ?? []).filter((p) => p.stock_qty <= p.low_stock_threshold).sort((a, b) => a.stock_qty - b.stock_qty),
    recent,
    daily: Array.from({ length: 7 }, (_, i) => { const from = nairobiDayStart(6 - i), to = nairobiDayStart(5 - i); return { day: from.toISOString(), total: w.filter((o) => { const d = new Date(o.created_at); return d >= from && d < to; }).reduce((a, o) => a + o.total, 0) }; }),
  };
}

// ---------------------------------------------------------------- orders
function mapOrder(r: Record<string, unknown>): Order {
  const items = ((r.order_items as Record<string, unknown>[]) ?? []).map((i) => ({ ...(i as unknown as Order["items"][number]), unit_price: num(i.unit_price), line_total: num(i.line_total) }));
  const history = ((r.order_status_history as { status: OrderStatus; created_at: string }[]) ?? []).map((h) => ({ status: h.status, at: h.created_at })).sort((a, b) => a.at.localeCompare(b.at));
  return { ...(r as unknown as Order), subtotal: num(r.subtotal), discount: num(r.discount), delivery_fee: num(r.delivery_fee), total: num(r.total), items, history };
}

export async function listOrders(status?: string, limit = 200, q?: string): Promise<Order[]> {
  if (DEMO_MODE) {
    let list = [...demo().orders].sort((a, b) => b.created_at.localeCompare(a.created_at));
    if (status) list = list.filter((o) => o.status === status);
    if (q) { const s = q.toLowerCase(); list = list.filter((o) => o.order_number.toLowerCase().includes(s) || o.customer_name.toLowerCase().includes(s) || o.phone.includes(s)); }
    return list.slice(0, limit);
  }
  const sb = await supabaseServer();
  let query = sb.from("orders").select("*, order_items(*)").order("created_at", { ascending: false }).limit(limit);
  if (status) query = query.eq("status", status);
  if (q) query = query.or(`order_number.ilike.%${q.replace(/[%,()]/g, "")}%,customer_name.ilike.%${q.replace(/[%,()]/g, "")}%,phone.ilike.%${q.replace(/[%,()]/g, "")}%`);
  const { data } = await query;
  return (data ?? []).map(mapOrder);
}

export async function getOrder(id: string): Promise<Order | null> {
  if (DEMO_MODE) return demo().orders.find((o) => o.id === id || o.order_number === id) ?? null;
  const sb = await supabaseServer();
  const { data } = await sb.from("orders").select("*, order_items(*), order_status_history(status, created_at)").or(`id.eq.${/^[0-9a-f-]{36}$/i.test(id) ? id : "00000000-0000-0000-0000-000000000000"},order_number.eq.${id.replace(/[^A-Za-z0-9]/g, "")}`).maybeSingle();
  return data ? mapOrder(data) : null;
}

export async function setOrderStatus(id: string, status: OrderStatus, paid?: boolean) {
  if (DEMO_MODE) {
    const o = demo().orders.find((x) => x.id === id);
    if (!o) return;
    if (status === "cancelled" && o.status !== "cancelled") {
      o.items.forEach((i) => { const p = demo().catalog.products.find((p) => p.id === i.product_id); if (p) p.stock_qty += i.quantity; });
    }
    if (o.status !== status) o.history.push({ status, at: new Date().toISOString() });
    o.status = status;
    if (paid) o.payment_status = "paid";
    return;
  }
  const sb = await supabaseServer();
  const patch: Record<string, unknown> = { status };
  if (paid) patch.payment_status = "paid";
  const { data: before } = await sb.from("orders").select("status, order_items(product_id, quantity)").eq("id", id).single();
  await sb.from("orders").update(patch).eq("id", id);
  // restock on cancellation
  if (before && status === "cancelled" && before.status !== "cancelled") {
    for (const i of before.order_items as { product_id: string | null; quantity: number }[]) {
      if (!i.product_id) continue;
      const { data: p } = await sb.from("products").select("stock_qty").eq("id", i.product_id).single();
      if (p) await sb.from("products").update({ stock_qty: p.stock_qty + i.quantity }).eq("id", i.product_id);
    }
    invalidateCatalog();
  }
}

// ---------------------------------------------------------------- part requests
export async function listRequests(status?: string): Promise<PartRequest[]> {
  if (DEMO_MODE) return demo().requests.filter((r) => !status || r.status === status);
  const sb = await supabaseServer();
  let q = sb.from("part_requests").select("*").order("created_at", { ascending: false }).limit(300);
  if (status) q = q.eq("status", status);
  const { data } = await q;
  const rows = (data ?? []) as PartRequest[];
  const withPhotos = rows.filter((r) => r.photo_path);
  if (withPhotos.length) {
    const { data: urls } = await sb.storage.from("part-request-photos").createSignedUrls(withPhotos.map((r) => r.photo_path!), 3600);
    urls?.forEach((u, i) => { withPhotos[i].photo_url = u.signedUrl; });
  }
  return rows.map((r) => ({ ...r, quoted_price: r.quoted_price == null ? null : num(r.quoted_price) }));
}

export async function updateRequest(id: string, patch: { status: RequestStatus; quoted_price: number | null; admin_notes: string | null }) {
  if (DEMO_MODE) { const r = demo().requests.find((x) => x.id === id); if (r) Object.assign(r, patch); return; }
  const sb = await supabaseServer();
  await sb.from("part_requests").update(patch).eq("id", id);
}

// ---------------------------------------------------------------- customers & trade
export async function listCustomers(): Promise<{ profiles: Profile[]; applications: TradeApplication[] }> {
  if (DEMO_MODE) return { profiles: demo().profiles, applications: demo().tradeApps };
  const sb = await supabaseServer();
  const [p, a] = await Promise.all([
    sb.from("profiles").select("*").order("created_at", { ascending: false }).limit(500),
    sb.from("trade_applications").select("*").order("created_at", { ascending: false }).limit(200),
  ]);
  return { profiles: (p.data ?? []) as Profile[], applications: (a.data ?? []) as TradeApplication[] };
}

export async function decideTradeApplication(id: string, approve: boolean) {
  if (DEMO_MODE) { const a = demo().tradeApps.find((x) => x.id === id); if (a) a.status = approve ? "approved" : "rejected"; return; }
  const sb = await supabaseServer();
  const { data: app } = await sb.from("trade_applications").update({ status: approve ? "approved" : "rejected" }).eq("id", id).select("user_id, phone, email").single();
  if (!approve || !app) return;
  // Upgrade the linked account – or find one by phone/email.
  let userId = app.user_id as string | null;
  if (!userId) {
    const ors = [app.phone && `phone.eq.${app.phone}`, app.email && `email.eq.${app.email}`].filter(Boolean).join(",");
    if (ors) { const { data } = await sb.from("profiles").select("id").or(ors).limit(1).maybeSingle(); userId = data?.id ?? null; }
  }
  if (userId) await sb.from("profiles").update({ role: "trade" }).eq("id", userId);
}

export async function setRole(profileId: string, role: Profile["role"]) {
  if (DEMO_MODE) return;
  const sb = await supabaseServer();
  await sb.from("profiles").update({ role }).eq("id", profileId);
}

// ---------------------------------------------------------------- products
export interface AdminProduct extends Product { brand_name?: string; category_name?: string }

export async function listAdminProducts(): Promise<AdminProduct[]> {
  if (DEMO_MODE) {
    const c = demo().catalog;
    return c.products.map((p) => ({ ...p, brand_name: c.brands.find((b) => b.id === p.brand_id)?.name, category_name: c.categories.find((x) => x.id === p.category_id)?.name }));
  }
  const sb = await supabaseServer();
  const [{ data }, { data: tp }, cat] = await Promise.all([
    sb.from("products").select("*, product_fitment(vehicle_id)").order("name").limit(10000),
    sb.from("product_trade_prices").select("*"),
    getCatalog(),
  ]);
  const tpm = new Map((tp ?? []).map((r) => [r.product_id, num(r.trade_price)]));
  return (data ?? []).map((r) => {
    const { product_fitment, ...p } = r as Record<string, unknown> & { product_fitment: { vehicle_id: string }[] };
    const prod = p as unknown as Product;
    return { ...prod, price: num(p.price), compare_at_price: p.compare_at_price == null ? null : num(p.compare_at_price), trade_price: tpm.get(prod.id) ?? null, fitment: product_fitment.map((f) => f.vehicle_id), brand_name: cat.brands.find((b) => b.id === prod.brand_id)?.name, category_name: cat.categories.find((c) => c.id === prod.category_id)?.name };
  });
}

export async function getAdminProduct(id: string) {
  return (await listAdminProducts()).find((p) => p.id === id) ?? null;
}

export interface ProductInput {
  id?: string; slug: string; name: string; part_number: string; oem_numbers: string[]; brand_id: string | null; category_id: string | null;
  grade: Product["grade"]; description: string; specs: Record<string, string>; price: number; trade_price: number | null; compare_at_price: number | null;
  stock_qty: number; low_stock_threshold: number; warranty_months: number; images: string[]; universal: boolean; is_active: boolean;
  fitment: string[]; frequently_bought: string[];
}

export async function saveProduct(input: ProductInput): Promise<string> {
  const { fitment, trade_price, id, ...row } = input;
  if (DEMO_MODE) {
    const c = demo().catalog;
    const existing = id ? c.products.find((p) => p.id === id) : c.products.find((p) => p.part_number === input.part_number);
    if (existing) { Object.assign(existing, row, { fitment, trade_price }); return existing.id; }
    const nid = `demo-prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    c.products.push({ ...row, id: nid, fitment, trade_price, popularity: 0, created_at: new Date().toISOString() });
    return nid;
  }
  const sb = await supabaseServer();
  const res = id
    ? await sb.from("products").update(row).eq("id", id).select("id").single()
    : await sb.from("products").upsert(row, { onConflict: "part_number" }).select("id").single();
  if (res.error) throw new Error(res.error.message);
  const pid = res.data.id as string;
  if (trade_price != null) await sb.from("product_trade_prices").upsert({ product_id: pid, trade_price });
  else await sb.from("product_trade_prices").delete().eq("product_id", pid);
  await sb.from("product_fitment").delete().eq("product_id", pid);
  if (fitment.length) await sb.from("product_fitment").insert(fitment.map((v) => ({ product_id: pid, vehicle_id: v })));
  invalidateCatalog();
  return pid;
}

export async function deleteProduct(id: string) {
  if (DEMO_MODE) { const c = demo().catalog; c.products = c.products.filter((p) => p.id !== id); return; }
  const sb = await supabaseServer();
  // Products referenced by orders are archived instead of deleted.
  const { count } = await sb.from("order_items").select("id", { count: "exact", head: true }).eq("product_id", id);
  if (count) await sb.from("products").update({ is_active: false }).eq("id", id);
  else await sb.from("products").delete().eq("id", id);
  invalidateCatalog();
}

export async function uploadProductImage(file: File): Promise<string> {
  if (DEMO_MODE) throw new Error("Image uploads need Supabase Storage (demo mode).");
  const sb = await supabaseServer();
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5);
  const path = `products/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb.storage.from("product-images").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return sb.storage.from("product-images").getPublicUrl(path).data.publicUrl;
}

// ---------------------------------------------------------------- vehicles, brands
export async function addVehicle(v: Omit<Vehicle, "id">) {
  if (DEMO_MODE) { demo().catalog.vehicles.push({ ...v, id: `demo-veh-${Date.now()}` }); return; }
  const sb = await supabaseServer();
  const { error } = await sb.from("vehicles").insert(v);
  if (error) throw new Error(error.message);
  invalidateCatalog();
}

export async function deleteVehicle(id: string) {
  if (DEMO_MODE) { const c = demo().catalog; c.vehicles = c.vehicles.filter((v) => v.id !== id); c.products.forEach((p) => (p.fitment = p.fitment.filter((f) => f !== id))); return; }
  const sb = await supabaseServer();
  await sb.from("vehicles").delete().eq("id", id);
  invalidateCatalog();
}

export async function ensureBrand(name: string): Promise<string> {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (DEMO_MODE) {
    const c = demo().catalog;
    const b = c.brands.find((x) => x.slug === slug);
    if (b) return b.id;
    const id = `demo-brand-${slug}`;
    c.brands.push({ id, slug, name });
    return id;
  }
  const sb = await supabaseServer();
  const { data } = await sb.from("brands").upsert({ slug, name }, { onConflict: "slug" }).select("id").single();
  invalidateCatalog();
  return data!.id;
}
