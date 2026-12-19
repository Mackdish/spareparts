import Link from "next/link";
import { Plus } from "lucide-react";
import { PageTitle } from "@/components/admin/ui";
import { GradeBadge } from "@/components/product/badges";
import { listAdminProducts } from "@/lib/admin-data";
import { formatKES } from "@/lib/format";

export const metadata = { title: "Products" };

export default async function AdminProducts({ searchParams }: { searchParams: Promise<{ q?: string; low?: string }> }) {
  const { q, low } = await searchParams;
  let products = await listAdminProducts();
  if (q) { const s = q.toLowerCase(); products = products.filter((p) => `${p.name} ${p.part_number} ${p.oem_numbers.join(" ")} ${p.brand_name}`.toLowerCase().includes(s)); }
  if (low) products = products.filter((p) => p.stock_qty <= p.low_stock_threshold);
  return (
    <>
      <PageTitle title="Products" sub={`${products.length} products`} actions={<><Link href="/admin/import" className="btn-outline btn-sm">Import / export CSV</Link><Link href="/admin/products/new" className="btn-primary btn-sm"><Plus className="size-4" /> Add product</Link></>} />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Search name, part number, OEM, brand" className="field h-10 max-w-sm text-sm" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="low" value="1" defaultChecked={!!low} className="size-4 accent-[#C8102E]" /> Low stock only</label>
        <button className="btn-outline btn-sm">Filter</button>
      </form>
      <div className="overflow-x-auto rounded-[12px] border border-line bg-elevated">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="bg-surface text-left text-xs uppercase tracking-wider text-muted">
            <tr><th className="px-4 py-3">Product</th><th className="px-4 py-3">Brand</th><th className="px-4 py-3">Grade</th><th className="px-4 py-3 text-right">Price</th><th className="px-4 py-3 text-right">Trade</th><th className="px-4 py-3 text-right">Stock</th><th className="px-4 py-3">Fits</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {products.map((p) => (
              <tr key={p.id} className={`hover:bg-surface ${!p.is_active ? "opacity-50" : ""}`}>
                <td className="px-4 py-2.5">
                  <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-well"><img src={p.images[0]} alt="" className="size-8 object-contain" /></span>
                    <span className="min-w-0"><span className="block max-w-xs truncate font-semibold hover:text-brand">{p.name}</span><span className="font-mono text-xs text-muted">{p.part_number}</span></span>
                  </Link>
                </td>
                <td className="px-4 py-2.5">{p.brand_name}</td>
                <td className="px-4 py-2.5"><GradeBadge grade={p.grade} /></td>
                <td className="px-4 py-2.5 text-right font-semibold">{formatKES(p.price)}</td>
                <td className="px-4 py-2.5 text-right text-muted">{p.trade_price != null ? formatKES(p.trade_price) : "–"}</td>
                <td className="px-4 py-2.5 text-right"><span className={`chip ${p.stock_qty === 0 ? "bg-brand text-white" : p.stock_qty <= p.low_stock_threshold ? "bg-sun/50 text-graphite" : "bg-surface"}`}>{p.stock_qty}</span></td>
                <td className="px-4 py-2.5 text-xs text-muted">{p.universal ? "Universal" : `${p.fitment.length} vehicle${p.fitment.length === 1 ? "" : "s"}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
