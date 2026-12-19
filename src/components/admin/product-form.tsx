"use client";
import { useActionState, useMemo, useState } from "react";
import { Loader2, Save, Search, X } from "lucide-react";
import { saveProductAction, type SaveState } from "@/app/admin/actions";
import type { AdminProduct } from "@/lib/admin-data";
import type { Brand, Category, Vehicle } from "@/lib/types";

export function ProductForm({ product, brands, categories, vehicles, others }: { product: AdminProduct | null; brands: Brand[]; categories: Category[]; vehicles: Vehicle[]; others: { id: string; name: string; part_number: string }[] }) {
  const [state, action, pending] = useActionState<SaveState, FormData>(saveProductAction, {});
  const [fit, setFit] = useState(new Set(product?.fitment ?? []));
  const [images, setImages] = useState(product?.images ?? []);
  const [vq, setVq] = useState("");
  const [fbtQ, setFbtQ] = useState("");
  const [fbt, setFbt] = useState(new Set(product?.frequently_bought ?? []));

  const groups = useMemo(() => {
    const m = new Map<string, Vehicle[]>();
    vehicles
      .filter((v) => !vq || `${v.make} ${v.model} ${v.engine} ${v.chassis_code}`.toLowerCase().includes(vq.toLowerCase()))
      .forEach((v) => { const k = `${v.make} ${v.model}`; m.set(k, [...(m.get(k) ?? []), v]); });
    return [...m.entries()];
  }, [vehicles, vq]);
  const toggle = (ids: string[], on: boolean) => { const s = new Set(fit); ids.forEach((i) => (on ? s.add(i) : s.delete(i))); setFit(s); };
  const p = product;

  return (
    <form action={action} className="grid grid-cols-1 gap-6 xl:grid-cols-[1.4fr_1fr]">
      {p && <input type="hidden" name="id" value={p.id} />}
      {[...fit].map((id) => <input key={id} type="hidden" name="fitment" value={id} />)}
      {[...fbt].map((id) => <input key={id} type="hidden" name="frequently_bought" value={id} />)}
      {images.map((src) => <input key={src} type="hidden" name="images" value={src} />)}

      <div className="space-y-6">
        <section className="rounded-[12px] border border-line bg-elevated p-5">
          <h2 className="mb-4 font-bold">Details</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><label className="label">Product name</label><input name="name" defaultValue={p?.name} className="field" required /></div>
            <div><label className="label">Part number</label><input name="part_number" defaultValue={p?.part_number} className="field font-mono uppercase" required /></div>
            <div><label className="label">URL slug <span className="font-normal text-muted">(auto if blank)</span></label><input name="slug" defaultValue={p?.slug} className="field font-mono text-sm" /></div>
            <div className="sm:col-span-2"><label className="label">OEM / cross-reference numbers <span className="font-normal text-muted">(comma separated)</span></label><input name="oem_numbers" defaultValue={p?.oem_numbers.join(", ")} className="field font-mono" /></div>
            <div>
              <label className="label">Brand</label>
              <select name="brand_id" defaultValue={p?.brand_id ?? ""} className="field"><option value="">—</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
              <input name="new_brand" placeholder="…or add a new brand" className="field mt-2 h-10 text-sm" />
            </div>
            <div><label className="label">Category</label><select name="category_id" defaultValue={p?.category_id ?? ""} className="field"><option value="">—</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div><label className="label">Grade</label><select name="grade" defaultValue={p?.grade ?? "oem"} className="field"><option value="genuine">Genuine</option><option value="oem">OEM-equivalent</option><option value="budget">Budget</option></select></div>
            <div><label className="label">Warranty (months)</label><input name="warranty_months" type="number" min={0} defaultValue={p?.warranty_months ?? 0} className="field" /></div>
            <div className="sm:col-span-2"><label className="label">Description</label><textarea name="description" rows={3} defaultValue={p?.description ?? ""} className="field" /></div>
            <div className="sm:col-span-2"><label className="label">Specifications <span className="font-normal text-muted">(one per line, “Name: value”)</span></label><textarea name="specs" rows={4} defaultValue={Object.entries(p?.specs ?? {}).map(([k, v]) => `${k}: ${v}`).join("\n")} className="field font-mono text-sm" /></div>
          </div>
        </section>

        <section className="rounded-[12px] border border-line bg-elevated p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">Vehicle fitment <span className="text-sm font-normal text-muted">({fit.size} selected)</span></h2>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="universal" defaultChecked={p?.universal} className="size-4 accent-[#C8102E]" /> Universal (fits most vehicles)</label>
          </div>
          <div className="relative mb-3"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" /><input value={vq} onChange={(e) => setVq(e.target.value)} placeholder="Filter by make, model, engine or chassis" className="field h-10 pl-9 text-sm" /></div>
          <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
            {groups.map(([name, list]) => {
              const all = list.every((v) => fit.has(v.id));
              return (
                <div key={name} className="rounded-[10px] border border-line">
                  <div className="flex items-center justify-between bg-surface px-3 py-2 text-sm font-semibold"><span>{name}</span><button type="button" onClick={() => toggle(list.map((v) => v.id), !all)} className="text-xs text-brand">{all ? "Clear" : "Select all"}</button></div>
                  {list.map((v) => (
                    <label key={v.id} className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-surface">
                      <input type="checkbox" checked={fit.has(v.id)} onChange={(e) => toggle([v.id], e.target.checked)} className="size-4 accent-[#C8102E]" />
                      <span className="w-24 font-mono text-xs">{v.chassis_code}</span><span className="flex-1">{v.engine}</span><span className="text-xs text-muted">{v.year_from}–{v.year_to}</span>
                    </label>
                  ))}
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-muted">Missing a vehicle? Add it under <a href="/admin/vehicles" className="text-brand">Vehicles</a>.</p>
        </section>
      </div>

      <div className="space-y-6">
        <section className="rounded-[12px] border border-line bg-elevated p-5">
          <h2 className="mb-4 font-bold">Pricing & stock</h2>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">Price (Ksh)</label><input name="price" type="number" min={0} step="1" defaultValue={p?.price} className="field" required /></div>
            <div><label className="label">Trade price</label><input name="trade_price" type="number" min={0} step="1" defaultValue={p?.trade_price ?? ""} className="field" /></div>
            <div><label className="label">Compare-at <span className="font-normal text-muted">(sale)</span></label><input name="compare_at_price" type="number" min={0} defaultValue={p?.compare_at_price ?? ""} className="field" /></div>
            <div><label className="label">Stock qty</label><input name="stock_qty" type="number" min={0} defaultValue={p?.stock_qty ?? 0} className="field" /></div>
            <div><label className="label">Low-stock alert at</label><input name="low_stock_threshold" type="number" min={0} defaultValue={p?.low_stock_threshold ?? 5} className="field" /></div>
            <label className="flex items-end gap-2 pb-3 text-sm"><input type="checkbox" name="is_active" defaultChecked={p?.is_active ?? true} className="size-4 accent-[#C8102E]" /> Visible in shop</label>
          </div>
        </section>

        <section className="rounded-[12px] border border-line bg-elevated p-5">
          <h2 className="mb-4 font-bold">Images</h2>
          <div className="mb-3 flex flex-wrap gap-2">
            {images.map((src) => (
              <div key={src} className="relative grid size-20 place-items-center rounded-lg bg-well">
                <img src={src} alt="" className="size-16 object-contain" />
                <button type="button" onClick={() => setImages(images.filter((i) => i !== src))} aria-label="Remove image" className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-graphite text-white"><X className="size-3" /></button>
              </div>
            ))}
          </div>
          <input name="new_images" type="file" accept="image/*" multiple className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-surface file:px-3 file:py-2 file:font-semibold" />
          <p className="mt-2 text-xs text-muted">Upload clean photos on a white or light-grey background. Stored in Supabase Storage.</p>
        </section>

        <section className="rounded-[12px] border border-line bg-elevated p-5">
          <h2 className="mb-3 font-bold">Frequently bought together</h2>
          <input value={fbtQ} onChange={(e) => setFbtQ(e.target.value)} placeholder="Search products" className="field mb-2 h-10 text-sm" />
          <div className="max-h-56 overflow-y-auto">
            {others.filter((o) => o.id !== p?.id && (fbt.has(o.id) || (fbtQ && `${o.name} ${o.part_number}`.toLowerCase().includes(fbtQ.toLowerCase())))).slice(0, 30).map((o) => (
              <label key={o.id} className="flex cursor-pointer items-center gap-2 py-1.5 text-sm">
                <input type="checkbox" checked={fbt.has(o.id)} onChange={(e) => { const s = new Set(fbt); if (e.target.checked) s.add(o.id); else s.delete(o.id); setFbt(s); }} className="size-4 accent-[#C8102E]" />
                <span className="flex-1 truncate">{o.name}</span><span className="font-mono text-xs text-muted">{o.part_number}</span>
              </label>
            ))}
          </div>
        </section>

        {state.error && <p className="rounded-lg bg-brand-50 p-3 text-sm font-semibold text-brand dark:bg-brand/10">{state.error}</p>}
        <button disabled={pending} className="btn-primary w-full">{pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save product</button>
      </div>
    </form>
  );
}
