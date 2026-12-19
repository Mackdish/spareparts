"use server";
import Papa from "papaparse";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  addVehicle, decideTradeApplication, deleteProduct, deleteVehicle, ensureBrand, listAdminProducts, saveProduct, setOrderStatus, setRole,
  updateRequest, uploadProductImage, type ProductInput,
} from "@/lib/admin-data";
import { getCatalog } from "@/lib/catalog";
import { slugify } from "@/lib/format";
import type { Grade, OrderStatus, RequestStatus, Role } from "@/lib/types";
import { requireAdmin } from "@/lib/viewer";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const n = (v: string) => (v === "" || isNaN(+v) ? null : +v);
const ORDER_STATUSES: OrderStatus[] = ["awaiting_payment", "received", "confirmed", "packed", "dispatched", "delivered", "cancelled"];

export async function updateOrderStatusAction(fd: FormData) {
  await requireAdmin();
  const status = s(fd, "status") as OrderStatus;
  if (!ORDER_STATUSES.includes(status)) return;
  await setOrderStatus(s(fd, "id"), status, fd.get("paid") === "on");
  revalidatePath("/admin", "layout");
}

export async function updateRequestAction(fd: FormData) {
  await requireAdmin();
  const status = s(fd, "status") as RequestStatus;
  if (!["new", "quoted", "won", "lost"].includes(status)) return;
  await updateRequest(s(fd, "id"), { status, quoted_price: n(s(fd, "quoted_price")), admin_notes: s(fd, "admin_notes").slice(0, 1000) || null });
  revalidatePath("/admin/requests");
}

export async function decideTradeAction(fd: FormData) {
  await requireAdmin();
  await decideTradeApplication(s(fd, "id"), s(fd, "decision") === "approve");
  revalidatePath("/admin/customers");
}

export async function setRoleAction(fd: FormData) {
  await requireAdmin();
  const role = s(fd, "role") as Role;
  if (!["customer", "trade", "admin"].includes(role)) return;
  await setRole(s(fd, "id"), role);
  revalidatePath("/admin/customers");
}

export type SaveState = { error?: string; ok?: boolean };

export async function saveProductAction(_: SaveState, fd: FormData): Promise<SaveState> {
  await requireAdmin();
  const name = s(fd, "name"), part_number = s(fd, "part_number").toUpperCase();
  const price = n(s(fd, "price"));
  if (!name || !part_number || price == null) return { error: "Name, part number and price are required." };
  const grade = s(fd, "grade") as Grade;
  if (!["genuine", "oem", "budget"].includes(grade)) return { error: "Choose a grade." };

  let brand_id = s(fd, "brand_id") || null;
  const newBrand = s(fd, "new_brand");
  if (newBrand) brand_id = await ensureBrand(newBrand);

  const specs: Record<string, string> = {};
  s(fd, "specs").split("\n").forEach((line) => { const i = line.indexOf(":"); if (i > 0) specs[line.slice(0, i).trim()] = line.slice(i + 1).trim(); });

  const images = fd.getAll("images").map(String).filter(Boolean);
  try {
    for (const f of fd.getAll("new_images")) {
      if (f instanceof File && f.size > 0) {
        if (!f.type.startsWith("image/") || f.size > 5 * 1024 * 1024) return { error: "Images must be under 5 MB." };
        images.push(await uploadProductImage(f));
      }
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Image upload failed" };
  }

  const input: ProductInput = {
    id: s(fd, "id") || undefined,
    slug: slugify(s(fd, "slug") || name),
    name, part_number,
    oem_numbers: s(fd, "oem_numbers").split(/[,\n]/).map((x) => x.trim().toUpperCase()).filter(Boolean),
    brand_id, category_id: s(fd, "category_id") || null, grade,
    description: s(fd, "description"), specs, price,
    trade_price: n(s(fd, "trade_price")), compare_at_price: n(s(fd, "compare_at_price")),
    stock_qty: Math.max(0, Math.floor(n(s(fd, "stock_qty")) ?? 0)),
    low_stock_threshold: Math.max(0, Math.floor(n(s(fd, "low_stock_threshold")) ?? 5)),
    warranty_months: Math.max(0, Math.floor(n(s(fd, "warranty_months")) ?? 0)),
    images: images.length ? images : ["/parts/oil-filter.svg"],
    universal: fd.get("universal") === "on",
    is_active: fd.get("is_active") === "on",
    fitment: fd.getAll("fitment").map(String),
    frequently_bought: fd.getAll("frequently_bought").map(String),
  };
  let id: string;
  try { id = await saveProduct(input); } catch (e) { return { error: e instanceof Error ? e.message : "Save failed" }; }
  revalidatePath("/", "layout");
  redirect(`/admin/products/${id}?saved=1`);
}

export async function deleteProductAction(fd: FormData) {
  await requireAdmin();
  await deleteProduct(s(fd, "id"));
  revalidatePath("/", "layout");
  redirect("/admin/products");
}

export async function addVehicleAction(fd: FormData) {
  await requireAdmin();
  const yf = n(s(fd, "year_from")), yt = n(s(fd, "year_to"));
  const v = { make: s(fd, "make"), model: s(fd, "model"), year_from: yf ?? 0, year_to: yt ?? 0, engine: s(fd, "engine"), chassis_code: s(fd, "chassis_code").toUpperCase() };
  if (!v.make || !v.model || !v.engine || !v.chassis_code || !yf || !yt || yt < yf) return;
  await addVehicle(v);
  revalidatePath("/", "layout");
}

export async function deleteVehicleAction(fd: FormData) {
  await requireAdmin();
  await deleteVehicle(s(fd, "id"));
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------- CSV import
export type ImportState = { ok?: boolean; error?: string; created?: number; updated?: number; errors?: string[] };

/** Columns: see CSV_COLUMNS in /admin/import. Rows are upserted by part_number. */
export async function importProductsAction(_: ImportState, fd: FormData): Promise<ImportState> {
  await requireAdmin();
  const file = fd.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose a CSV file." };
  if (file.size > 5 * 1024 * 1024) return { error: "CSV must be under 5 MB." };
  const parsed = Papa.parse<Record<string, string>>(await file.text(), { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim().toLowerCase() });
  if (!parsed.data.length) return { error: "No rows found." };

  const catalog = await getCatalog();
  const existing = new Map((await listAdminProducts()).map((p) => [p.part_number.toUpperCase(), p]));
  const brandBySlug = new Map(catalog.brands.map((b) => [b.slug, b.id]));
  const catBy = (v: string) => catalog.categories.find((c) => c.slug === slugify(v) || c.name.toLowerCase() === v.toLowerCase())?.id ?? null;
  const vehByChassis = (code: string) => catalog.vehicles.filter((v) => v.chassis_code.toUpperCase() === code.trim().toUpperCase()).map((v) => v.id);
  const errors: string[] = [];
  let created = 0, updated = 0;

  for (const [i, r] of parsed.data.entries()) {
    const row = i + 2;
    const pn = (r.part_number ?? "").trim().toUpperCase();
    const name = (r.name ?? "").trim();
    const price = n((r.price ?? "").replace(/[^\d.]/g, ""));
    if (!pn || !name || price == null) { errors.push(`Row ${row}: part_number, name and price are required`); continue; }
    const grade = ((r.grade ?? "oem").trim().toLowerCase().replace("oem-equivalent", "oem")) as Grade;
    if (!["genuine", "oem", "budget"].includes(grade)) { errors.push(`Row ${row}: grade must be genuine, oem or budget`); continue; }
    let brand_id: string | null = null;
    if (r.brand?.trim()) brand_id = brandBySlug.get(slugify(r.brand)) ?? (await ensureBrand(r.brand.trim()));
    const fitment = (r.fitment ?? "").split("|").filter(Boolean).flatMap(vehByChassis);
    const unknown = (r.fitment ?? "").split("|").filter((c) => c && !vehByChassis(c).length);
    if (unknown.length) errors.push(`Row ${row}: unknown chassis codes ignored: ${unknown.join(", ")}`);
    const specs: Record<string, string> = {};
    (r.specs ?? "").split("|").forEach((kv) => { const j = kv.indexOf("="); if (j > 0) specs[kv.slice(0, j).trim()] = kv.slice(j + 1).trim(); });
    const prev = existing.get(pn);
    try {
      await saveProduct({
        id: prev?.id,
        slug: slugify(r.slug || prev?.slug || name),
        name, part_number: pn,
        oem_numbers: (r.oem_numbers ?? "").split("|").map((x) => x.trim().toUpperCase()).filter(Boolean),
        brand_id, category_id: r.category ? catBy(r.category) : prev?.category_id ?? null, grade,
        description: r.description ?? prev?.description ?? "", specs: Object.keys(specs).length ? specs : prev?.specs ?? {},
        price, trade_price: n((r.trade_price ?? "").replace(/[^\d.]/g, "")), compare_at_price: n((r.compare_at_price ?? "").replace(/[^\d.]/g, "")),
        stock_qty: Math.max(0, Math.floor(n(r.stock_qty ?? "") ?? prev?.stock_qty ?? 0)),
        low_stock_threshold: Math.floor(n(r.low_stock_threshold ?? "") ?? prev?.low_stock_threshold ?? 5),
        warranty_months: Math.floor(n(r.warranty_months ?? "") ?? prev?.warranty_months ?? 0),
        images: (r.images ?? "").split("|").filter(Boolean).length ? (r.images ?? "").split("|").filter(Boolean) : prev?.images ?? ["/parts/oil-filter.svg"],
        universal: ["1", "true", "yes"].includes((r.universal ?? "").toLowerCase()),
        is_active: !["0", "false", "no"].includes((r.is_active ?? "true").toLowerCase()),
        fitment: fitment.length || r.fitment ? fitment : prev?.fitment ?? [],
        frequently_bought: prev?.frequently_bought ?? [],
      });
      if (prev) updated++; else created++;
    } catch (e) {
      errors.push(`Row ${row}: ${e instanceof Error ? e.message : "failed"}`);
    }
  }
  revalidatePath("/", "layout");
  return { ok: true, created, updated, errors: errors.slice(0, 50) };
}
