import Link from "next/link";
import { Car, ChevronRight, SearchX } from "lucide-react";
import { ProductGrid } from "./product-grid";
import { Filters, SortSelect } from "./filters";
import { GarageCta } from "./garage-cta";
import { queryProducts, type ProductQuery, type SortKey } from "@/lib/catalog";
import { GRADE_LABEL } from "@/lib/config";
import type { Catalog, GarageVehicle, Grade } from "@/lib/types";

export type SP = Record<string, string | string[] | undefined>;
const all = (v: string | string[] | undefined) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const one = (v: string | string[] | undefined) => all(v)[0];
const PER_PAGE = 24;

export function CatalogueView({ catalog, garage, sp, base, title, intro, crumbs }: {
  catalog: Catalog; garage: GarageVehicle | null; sp: SP;
  base: { category?: string; make?: string; model?: string };
  title: string; intro?: string; crumbs: { label: string; href?: string }[];
}) {
  const num = (v?: string) => (v && !isNaN(+v) ? +v : undefined);
  const query: ProductQuery = {
    q: one(sp.q),
    categories: base.category ? [base.category] : all(sp.category),
    make: base.make,
    model: base.model,
    brands: all(sp.brand),
    grades: all(sp.grade) as Grade[],
    min: num(one(sp.min)),
    max: num(one(sp.max)),
    inStock: one(sp.stock) === "1",
    fitOnly: one(sp.fit) === "1",
    sort: (one(sp.sort) as SortKey) || "popular",
  };
  const results = queryProducts(catalog, query, garage);
  const page = Math.max(1, num(one(sp.page)) ?? 1);
  const pages = Math.max(1, Math.ceil(results.length / PER_PAGE));
  const shown = results.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  // facet counts based on the path scope (+search) only
  const scope = queryProducts(catalog, { q: query.q, categories: query.categories, make: query.make, model: query.model }, null);
  const count = (fn: (p: (typeof scope)[number]) => boolean) => scope.filter(fn).length;
  const brands = catalog.brands.map((b) => ({ value: b.slug, label: b.name, count: count((p) => p.brand_id === b.id) })).filter((b) => b.count > 0);
  const grades = (Object.keys(GRADE_LABEL) as Grade[]).map((g) => ({ value: g, label: GRADE_LABEL[g], count: count((p) => p.grade === g) }));
  const categories = catalog.categories.map((c) => ({ value: c.slug, label: c.name, count: count((p) => p.category_id === c.id) })).filter((c) => c.count > 0);

  const pageHref = (n: number) => { const u = new URLSearchParams(); Object.entries(sp).forEach(([k, v]) => all(v).forEach((x) => k !== "page" && u.append(k, x))); u.set("page", String(n)); return `?${u}`; };

  return (
    <div className="container-x py-6 sm:py-8">
      <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1 text-xs text-muted">
        {crumbs.map((c, i) => (
          <span key={i} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="size-3" />}
            {c.href ? <Link href={c.href} className="hover:text-fg">{c.label}</Link> : <span className="text-fg">{c.label}</span>}
          </span>
        ))}
      </nav>
      <div className="mb-5 flex flex-col gap-1">
        <h1 className="text-2xl font-black sm:text-4xl">{title}</h1>
        {intro && <p className="max-w-2xl text-sm text-muted sm:text-base">{intro}</p>}
      </div>

      <GarageCta garage={garage} fitOnly={query.fitOnly ?? false} />

      <div className="grid grid-cols-1 gap-x-8 lg:grid-cols-[240px_1fr]">
        <Filters brands={brands} grades={grades} categories={categories} hasGarage={!!garage} garageLabel={garage ? `${garage.make} ${garage.model} ${garage.year}` : undefined} hideCategory={!!base.category} />
        <div className="min-w-0">
          <div className="-mt-10 mb-4 flex items-center justify-end gap-2 lg:mt-0 lg:justify-between">
            <p className="hidden text-sm text-muted lg:block"><b className="text-fg">{results.length}</b> part{results.length === 1 ? "" : "s"}{query.q ? <> for “{query.q}”</> : null}</p>
            <SortSelect />
          </div>
          <p className="mb-3 text-sm text-muted lg:hidden"><b className="text-fg">{results.length}</b> part{results.length === 1 ? "" : "s"}{query.q ? <> for “{query.q}”</> : null}</p>
          {shown.length ? (
            <ProductGrid products={shown} catalog={catalog} garage={garage} priorityCount={4} />
          ) : (
            <div className="card flex flex-col items-center px-6 py-16 text-center">
              <SearchX className="size-10 text-muted" />
              <h2 className="mt-3 text-xl font-extrabold">No parts found</h2>
              <p className="mt-1 max-w-sm text-sm text-muted">Try removing a filter or checking the part number. We can also source it for you.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Link href="/request-part" className="btn-primary">Request this part</Link>
                <Link href="/parts" className="btn-outline">Browse all parts</Link>
              </div>
            </div>
          )}
          {pages > 1 && (
            <nav className="mt-8 flex justify-center gap-1.5" aria-label="Pagination">
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <Link key={n} href={pageHref(n)} aria-current={n === page ? "page" : undefined} className={`grid size-10 place-items-center rounded-[10px] text-sm font-semibold ${n === page ? "bg-graphite text-white dark:bg-white dark:text-graphite" : "border border-line hover:border-fg/40"}`}>{n}</Link>
              ))}
            </nav>
          )}
        </div>
      </div>
      {garage === null && results.length > 0 && (
        <p className="mt-8 flex items-center justify-center gap-2 text-center text-sm text-muted"><Car className="size-4" /> Tip: add your vehicle in My Garage to see exactly what fits.</p>
      )}
    </div>
  );
}
