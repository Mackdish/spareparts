import "server-only";
import seed from "../../data/seed.json";
import type { Catalog, Order, PartRequest, Product, Profile, TradeApplication } from "./types";

/**
 * In-memory store used when Supabase is not configured (DEMO MODE).
 * Data resets when the server restarts. Never used once Supabase env vars are set.
 */
interface DemoStore {
  catalog: Catalog;
  orders: Order[];
  requests: PartRequest[];
  tradeApps: TradeApplication[];
  profiles: Profile[];
  promos: { code: string; kind: "percent" | "fixed"; value: number; min_subtotal: number }[];
  seq: number;
}

const g = globalThis as unknown as { __csDemo?: DemoStore };

function hoursAgo(h: number) {
  return new Date(Date.now() - h * 3600_000).toISOString();
}

function build(): DemoStore {
  const catalog = structuredClone(seed) as unknown as Catalog;
  catalog.products = (catalog.products as Product[]).map((p) => ({ ...p, trade_price: p.trade_price ?? null }));
  const byName = (s: string) => catalog.products.find((p) => p.name.startsWith(s))!;
  const mk = (n: number, name: string, phone: string, status: Order["status"], h: number, items: [string, number][], method: Order["delivery_method"] = "boda", pay: Order["payment_method"] = "mpesa"): Order => {
    const lines = items.map(([s, q]) => { const p = byName(s); return { product_id: p.id, name: p.name, part_number: p.part_number, unit_price: p.price, quantity: q, line_total: p.price * q }; });
    const subtotal = lines.reduce((a, l) => a + l.line_total, 0);
    const fee = { pickup: 0, boda: 300, outskirts: 500, courier: 600 }[method];
    const steps = ["received", "confirmed", "packed", "dispatched", "delivered"];
    const idx = steps.indexOf(status);
    return {
      id: `demo-order-${n}`, order_number: `CS${n}`, user_id: null, customer_name: name, phone, email: null,
      delivery_method: method, delivery_fee: fee, county: method === "courier" ? "Nakuru" : "Nairobi",
      town: method === "courier" ? "Nakuru Town" : "Westlands", landmark: "Near the main stage",
      payment_method: pay, payment_status: status === "awaiting_payment" ? "pending" : "paid", status,
      subtotal, discount: 0, total: subtotal + fee, promo_code: null, notes: null, created_at: hoursAgo(h), items: lines,
      history: idx >= 0 ? steps.slice(0, idx + 1).map((s, i) => ({ status: s as Order["status"], at: hoursAgo(h - i * 2) })) : [{ status, at: hoursAgo(h) }],
    };
  };
  const orders = [
    mk(10001, "Peter Kamau", "+254712345678", "delivered", 150, [["Advics Front Brake Pads", 1], ["Bosch DOT 4", 1]]),
    mk(10002, "Grace Wanjiru", "+254722000111", "delivered", 100, [["Oil Filter – Toyota", 2], ["Toyota Motor Oil", 1]], "pickup", "cod"),
    mk(10003, "Mwangi Auto Garage", "+254733222333", "dispatched", 30, [["Sakura Oil Filter C-1139", 10], ["Denso Iridium", 8]], "outskirts"),
    mk(10004, "Achieng Otieno", "+254701555444", "packed", 8, [["KYB Front Shock Absorber – Probox", 2]], "courier"),
    mk(10005, "Brian Kiprop", "+254110223344", "confirmed", 5, [["Chloride Exide", 1]], "boda", "cod"),
    mk(10006, "Faith Njeri", "+254799887766", "received", 2, [["Bridgestone Ecopia", 4]]),
    mk(10007, "John Ouma", "+254745678901", "awaiting_payment", 1, [["555 Front Stabilizer Link", 2]]),
  ];
  return {
    catalog,
    orders,
    requests: [
      { id: "demo-req-1", make: "Toyota", model: "Noah", year: 2009, chassis_number: "ZRR70-0123456", description: "Rear right tail lamp assembly", photo_path: null, name: "Samuel Mutua", phone: "+254711222333", email: null, status: "new", quoted_price: null, admin_notes: null, created_at: hoursAgo(3) },
      { id: "demo-req-2", make: "Nissan", model: "Wingroad", year: 2010, chassis_number: "Y12-112233", description: "CVT oil cooler hose", photo_path: null, name: "Lucy Akinyi", phone: "+254722333444", email: "lucy@example.com", status: "quoted", quoted_price: 4500, admin_notes: "Quoted genuine, 2 days", created_at: hoursAgo(26) },
      { id: "demo-req-3", make: "Isuzu", model: "FRR", year: 2015, chassis_number: "", description: "Clutch master cylinder", photo_path: null, name: "Transline Fleet", phone: "+254733444555", email: null, status: "won", quoted_price: 12800, admin_notes: null, created_at: hoursAgo(70) },
    ],
    tradeApps: [
      { id: "demo-trade-1", user_id: null, business_name: "Mwangi Auto Garage", contact_name: "James Mwangi", phone: "+254733222333", email: "mwangi.garage@example.com", location: "Industrial Area, Nairobi", kra_pin: "P051234567X", business_type: "Garage / mechanic", monthly_volume: "Ksh 100k – 300k", notes: "Mostly Toyota and Nissan", status: "pending", created_at: hoursAgo(20) },
    ],
    profiles: [],
    promos: [
      { code: "KARIBU10", kind: "percent", value: 10, min_subtotal: 3000 },
      { code: "GARAGE500", kind: "fixed", value: 500, min_subtotal: 5000 },
    ],
    seq: 10008,
  };
}

export function demo(): DemoStore {
  if (!g.__csDemo) g.__csDemo = build();
  return g.__csDemo;
}
