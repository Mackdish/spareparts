import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, ChevronLeft, ExternalLink, Trash2 } from "lucide-react";
import { deleteProductAction } from "@/app/admin/actions";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { ProductForm } from "@/components/admin/product-form";
import { PageTitle } from "@/components/admin/ui";
import { listAdminProducts } from "@/lib/admin-data";
import { getCatalog } from "@/lib/catalog";

export const metadata = { title: "Edit product" };

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const [{ id }, { saved }] = await Promise.all([params, searchParams]);
  const [c, all] = await Promise.all([getCatalog(), listAdminProducts()]);
  const p = all.find((x) => x.id === id);
  if (!p) notFound();
  return (
    <>
      <Link href="/admin/products" className="mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-fg"><ChevronLeft className="size-4" /> Products</Link>
      <PageTitle title={p.name} sub={p.part_number} actions={<>
        <Link href={`/product/${p.slug}`} target="_blank" className="btn-outline btn-sm"><ExternalLink className="size-4" /> View in shop</Link>
        <form action={deleteProductAction}><input type="hidden" name="id" value={p.id} /><ConfirmButton message="Delete this product? Products with past orders are hidden instead of deleted." className="btn-outline btn-sm text-brand"><Trash2 className="size-4" /> Delete</ConfirmButton></form>
      </>} />
      {saved && <p className="mb-4 flex items-center gap-2 rounded-[12px] bg-emerald-50 p-3 text-sm font-semibold text-emerald-700 dark:bg-emerald-500/10"><CheckCircle2 className="size-4" /> Saved</p>}
      <ProductForm product={p} brands={c.brands} categories={c.categories} vehicles={c.vehicles} others={all.map((x) => ({ id: x.id, name: x.name, part_number: x.part_number }))} />
    </>
  );
}
