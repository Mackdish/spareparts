import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogueView, type SP } from "@/components/catalog/catalogue-view";
import { getCatalog, getCatalogFor } from "@/lib/catalog";
import { slugify } from "@/lib/format";
import { readGarage } from "@/lib/garage-server";
import { PART_TERMS, resolvePartsPath, type PartsRoute } from "@/lib/routes";
import { getViewer } from "@/lib/viewer";

type Props = { params: Promise<{ slug: string[] }>; searchParams: Promise<SP> };

function describe(r: PartsRoute) {
  const vehicle = r.make ? `${r.make}${r.model ? " " + r.model : ""}` : "";
  const cat = r.category?.name ?? r.term?.label;
  const title = vehicle && cat ? `${vehicle} ${cat}` : vehicle ? `${vehicle} Spare Parts` : cat!;
  const intro = vehicle && cat
    ? `${cat} for the ${vehicle} – genuine and OEM-quality, matched by chassis code and engine.`
    : vehicle
      ? `Genuine and aftermarket spare parts for the ${vehicle}. Select your year and engine in My Garage for an exact fit.`
      : r.category?.description ?? `Shop ${cat?.toLowerCase()} from genuine and OEM-quality brands.`;
  return { title, intro };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const r = resolvePartsPath(await getCatalog(), slug);
  if (!r) return {};
  const { title, intro } = describe(r);
  return {
    title: `${title} in Kenya – Genuine & OEM`,
    description: `${intro} Prices in KES, M-Pesa payments, same-day Nairobi delivery and countrywide courier.`,
    alternates: { canonical: `/parts/${slug.join("/")}` },
    openGraph: { title: `${title} | Clean Spares`, description: intro },
  };
}

export default async function PartsSegmentPage({ params, searchParams }: Props) {
  const [{ slug }, sp, viewer, garage] = await Promise.all([params, searchParams, getViewer(), readGarage()]);
  const catalog = await getCatalogFor(viewer);
  const r = resolvePartsPath(catalog, slug);
  if (!r) notFound();
  const { title, intro } = describe(r);
  const crumbs: { label: string; href?: string }[] = [{ label: "Home", href: "/" }, { label: "Parts", href: "/parts" }];
  if (r.make) crumbs.push({ label: r.make, href: r.model || r.category ? `/parts/${slugify(r.make)}` : undefined });
  if (r.model) crumbs.push({ label: r.model, href: r.category ? `/parts/${slugify(r.make!)}/${slugify(r.model)}` : undefined });
  if (r.category || r.term) crumbs.push({ label: (r.category?.name ?? r.term?.label)! });
  return (
    <>
      <CatalogueView
        catalog={catalog}
        garage={garage}
        sp={r.term ? { ...sp, q: [r.term.q, typeof sp.q === "string" ? sp.q : ""].join(" ").trim() } : sp}
        base={{ category: r.category?.slug, make: r.make ? slugify(r.make) : undefined, model: r.model ? slugify(r.model) : undefined }}
        title={title}
        intro={intro}
        crumbs={crumbs}
      />
      {r.make && r.model && !r.category && !r.term && (
        <div className="container-x -mt-6">
          <p className="mb-3 text-sm font-bold">Shop {r.make} {r.model} by category</p>
          <div className="flex flex-wrap gap-2">
            {catalog.categories.map((c) => (
              <a key={c.id} href={`/parts/${slugify(r.make!)}/${slugify(r.model!)}/${c.slug}`} className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold hover:border-brand hover:text-brand">{r.model} {c.name}</a>
            ))}
            {PART_TERMS.map((t) => (
              <a key={t} href={`/parts/${slugify(r.make!)}/${slugify(r.model!)}/${t}`} className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold hover:border-brand hover:text-brand">{r.model} {t.replace(/-/g, " ")}</a>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
