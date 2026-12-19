import "server-only";
import { demo } from "./demo-store";
import { DEMO_MODE } from "./env";
import { normalizePart, slugify } from "./format";
import { fitStatus } from "./garage";
import { effectivePrice } from "./pricing";
import { supabasePublic, supabaseServer } from "./supabase/server";
import type { Catalog, GarageVehicle, Grade, Product, Viewer } from "./types";

/*
 * Catalogue access.
 * The public catalogue (without trade prices) is loaded once and cached in memory for 60s,
 * then filtered in-process. That keeps every page fast for a shop with a few thousand SKUs.
 * If the range grows far beyond that, move queryProducts() filters into SQL.
 */

let cache: { at: number; data: Catalog } | null = null;
const TTL = 60_000;

export function invalidateCatalog() {
  cache = null;
}

async function loadFromSupabase(): Promise<Catalog> {
  const sb = supabasePublic();
  const [cats, brands, vehicles, products] = await Promise.all([
    sb.from("categories").select("*").order("sort_order"),
    sb.from("brands").select("*").order("name"),
    sb.from("vehicles").select("*").order("make").order("model").order("year_from"),
    sb.from("products").select("*, product_fitment(vehicle_id)").eq("is_active", true).limit(10000),
  ]);
  const err = cats.error || brands.error || vehicles.error || products.error;
  if (err) throw new Error(`Catalogue load failed: ${err.message}`);
  return {
    categories: cats.data!,
    brands: brands.data!,
    vehicles: vehicles.data!,
    products: products.data!.map((r: Record<string, unknown>) => {
      const { product_fitment, ...p } = r as { product_fitment: { vehicle_id: string }[] } & Record<string, unknown>;
      return {
        ...(p as unknown as Product),
        price: Number(p.price),
        compare_at_price: p.compare_at_price == null ? null : Number(p.compare_at_price),
        trade_price: null,
        fitment: product_fitment.map((f) => f.vehicle_id),
      };
    }),
  };
}

export async function getCatalog(): Promise<Catalog> {
  if (DEMO_MODE) {
    const c = demo().catalog;
    // never leak trade prices from the base catalogue
    return { ...c, products: c.products.map((p) => ({ ...p, trade_price: null })) };
  }
  if (cache && Date.now() - cache.at < TTL) return cache.data;
  const data = await loadFromSupabase();
  cache = { at: Date.now(), data };
  return data;
}

/** Catalogue with trade prices merged in when the viewer is a trade/admin account. */
export async function getCatalogFor(viewer: Viewer): Promise<Catalog> {
  const c = await getCatalog();
  if (!viewer.isTrade) return c;
  let prices: Map<string, number>;
  if (DEMO_MODE) {
    prices = new Map(demo().catalog.products.map((p) => [p.id, p.trade_price ?? p.price]));
  } else {
    const sb = await supabaseServer();
    const { data } = await sb.from("product_trade_prices").select("product_id, trade_price");
    prices = new Map((data ?? []).map((r) => [r.product_id as string, Number(r.trade_price)]));
  }
  return { ...c, products: c.products.map((p) => ({ ...p, trade_price: prices.get(p.id) ?? null })) };
}

export { effectivePrice };

// ---------------------------------------------------------------------------
// Search & filtering
// ---------------------------------------------------------------------------

export type SortKey = "popular" | "price-asc" | "price-desc" | "newest";

export interface ProductQuery {
  q?: string;
  categories?: string[]; // slugs
  brands?: string[]; // slugs
  grades?: Grade[];
  min?: number;
  max?: number;
  inStock?: boolean;
  fitOnly?: boolean;
  make?: string; // slug
  model?: string; // slug
  sort?: SortKey;
}

function searchMatcher(catalog: Catalog, q: string) {
  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean).map((t) => (t.length > 3 && t.endsWith("s") && !t.endsWith("ss") ? t.slice(0, -1) : t));
  const brandName = new Map(catalog.brands.map((b) => [b.id, b.name.toLowerCase()]));
  const catName = new Map(catalog.categories.map((c) => [c.id, c.name.toLowerCase()]));
  const vehicleText = new Map(catalog.vehicles.map((v) => [v.id, `${v.make} ${v.model} ${v.engine}`.toLowerCase()]));
  const vehicleChassis = new Map(catalog.vehicles.map((v) => [v.id, normalizePart(v.chassis_code)]));

  return (p: Product) =>
    tokens.every((t) => {
      const tn = normalizePart(t.split("-")[0].length >= 3 && /^[a-z]{2,4}\d/i.test(t) ? t.split("-")[0] : t);
      const text = `${p.name} ${brandName.get(p.brand_id ?? "") ?? ""} ${catName.get(p.category_id ?? "") ?? ""}`.toLowerCase();
      if (text.includes(t)) return true;
      if (tn.length >= 3) {
        if (normalizePart(p.part_number).includes(tn)) return true;
        if (p.oem_numbers.some((o) => normalizePart(o).includes(tn))) return true;
        // chassis / frame number prefix, e.g. "NZE141" or "NZE141-6012345"
        if (p.fitment.some((vid) => { const c = vehicleChassis.get(vid) ?? ""; return c.startsWith(tn) || tn.startsWith(c); })) return true;
      }
      return p.fitment.some((vid) => (vehicleText.get(vid) ?? "").includes(t));
    });
}

export function queryProducts(catalog: Catalog, query: ProductQuery, garage: GarageVehicle | null): Product[] {
  let list = catalog.products.filter((p) => p.is_active);
  if (query.q?.trim()) list = list.filter(searchMatcher(catalog, query.q.trim()));
  if (query.categories?.length) {
    const ids = new Set(catalog.categories.filter((c) => query.categories!.includes(c.slug)).map((c) => c.id));
    list = list.filter((p) => p.category_id && ids.has(p.category_id));
  }
  if (query.make) {
    const ids = new Set(
      catalog.vehicles
        .filter((v) => slugify(v.make) === query.make && (!query.model || slugify(v.model) === query.model))
        .map((v) => v.id),
    );
    list = list.filter((p) => p.fitment.some((f) => ids.has(f)));
  }
  if (query.brands?.length) {
    const ids = new Set(catalog.brands.filter((b) => query.brands!.includes(b.slug)).map((b) => b.id));
    list = list.filter((p) => p.brand_id && ids.has(p.brand_id));
  }
  if (query.grades?.length) list = list.filter((p) => query.grades!.includes(p.grade));
  if (query.min != null) list = list.filter((p) => effectivePrice(p) >= query.min!);
  if (query.max != null) list = list.filter((p) => effectivePrice(p) <= query.max!);
  if (query.inStock) list = list.filter((p) => p.stock_qty > 0);
  if (query.fitOnly && garage) list = list.filter((p) => fitStatus(p, garage) !== "nofit");

  const sort = query.sort ?? "popular";
  const sorted = [...list];
  if (sort === "price-asc") sorted.sort((a, b) => effectivePrice(a) - effectivePrice(b));
  else if (sort === "price-desc") sorted.sort((a, b) => effectivePrice(b) - effectivePrice(a));
  else if (sort === "newest") sorted.sort((a, b) => b.created_at.localeCompare(a.created_at));
  else sorted.sort((a, b) => b.popularity - a.popularity);

  // When a vehicle is selected, float fitting parts to the top
  if (garage && !query.fitOnly) {
    const rank = (p: Product) => ({ fits: 0, universal: 1, nofit: 2, none: 2 })[fitStatus(p, garage)];
    sorted.sort((a, b) => rank(a) - rank(b));
  }
  return sorted;
}

export function lookups(catalog: Catalog) {
  return {
    brand: (id: string | null) => catalog.brands.find((b) => b.id === id),
    category: (id: string | null) => catalog.categories.find((c) => c.id === id),
    vehicle: (id: string) => catalog.vehicles.find((v) => v.id === id),
  };
}

export function makesAndModels(catalog: Catalog) {
  const map = new Map<string, Set<string>>();
  for (const v of catalog.vehicles) {
    if (!map.has(v.make)) map.set(v.make, new Set());
    map.get(v.make)!.add(v.model);
  }
  return [...map.entries()].map(([make, models]) => ({ make, models: [...models].sort() }));
}
