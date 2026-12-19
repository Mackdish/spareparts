import { ProductCard } from "@/components/product/product-card";
import { lookups } from "@/lib/catalog";
import { fitStatus } from "@/lib/garage";
import type { Catalog, GarageVehicle, Product } from "@/lib/types";

export function ProductGrid({ products, catalog, garage, cols = "default", priorityCount = 0 }: { products: Product[]; catalog: Catalog; garage: GarageVehicle | null; cols?: "default" | "wide"; priorityCount?: number }) {
  const L = lookups(catalog);
  return (
    <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${cols === "wide" ? "md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5" : "md:grid-cols-3 lg:grid-cols-4"}`}>
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} brand={L.brand(p.brand_id)?.name} fit={fitStatus(p, garage)} garage={garage} priority={i < priorityCount} />
      ))}
    </div>
  );
}
