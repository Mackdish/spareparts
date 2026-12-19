import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { ProductForm } from "@/components/admin/product-form";
import { PageTitle } from "@/components/admin/ui";
import { listAdminProducts } from "@/lib/admin-data";
import { getCatalog } from "@/lib/catalog";

export const metadata = { title: "New product" };

export default async function NewProduct() {
  const [c, all] = await Promise.all([getCatalog(), listAdminProducts()]);
  return (
    <>
      <Link href="/admin/products" className="mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-fg"><ChevronLeft className="size-4" /> Products</Link>
      <PageTitle title="Add product" />
      <ProductForm product={null} brands={c.brands} categories={c.categories} vehicles={c.vehicles} others={all.map((p) => ({ id: p.id, name: p.name, part_number: p.part_number }))} />
    </>
  );
}
