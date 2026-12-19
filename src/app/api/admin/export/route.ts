import Papa from "papaparse";
import { listAdminProducts } from "@/lib/admin-data";
import { getCatalog } from "@/lib/catalog";
import { getViewer } from "@/lib/viewer";

import { CSV_COLUMNS } from "@/lib/csv";

export async function GET(req: Request) {
  const viewer = await getViewer();
  if (!viewer.isAdmin) return new Response("Forbidden", { status: 403 });
  const template = new URL(req.url).searchParams.get("template") === "1";
  const [products, catalog] = await Promise.all([listAdminProducts(), getCatalog()]);
  const rows = (template ? products.slice(0, 2) : products).map((p) => ({
    part_number: p.part_number, name: p.name, slug: p.slug, brand: p.brand_name ?? "",
    category: catalog.categories.find((c) => c.id === p.category_id)?.slug ?? "", grade: p.grade,
    price: p.price, trade_price: p.trade_price ?? "", compare_at_price: p.compare_at_price ?? "",
    stock_qty: p.stock_qty, low_stock_threshold: p.low_stock_threshold, warranty_months: p.warranty_months,
    oem_numbers: p.oem_numbers.join("|"),
    fitment: p.fitment.map((id) => catalog.vehicles.find((v) => v.id === id)?.chassis_code).filter(Boolean).join("|"),
    universal: p.universal ? "true" : "false", images: p.images.join("|"), description: p.description ?? "",
    specs: Object.entries(p.specs).map(([k, v]) => `${k}=${v}`).join("|"), is_active: p.is_active ? "true" : "false",
  }));
  const csv = Papa.unparse({ fields: CSV_COLUMNS, data: rows.map((r) => CSV_COLUMNS.map((c) => (r as Record<string, unknown>)[c])) });
  const name = template ? "clean-spares-products-template.csv" : `clean-spares-products-${new Date().toISOString().slice(0, 10)}.csv`;
  return new Response("\uFEFF" + csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"` } });
}
