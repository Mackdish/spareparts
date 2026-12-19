import type { Metadata } from "next";
import { CatalogueView, type SP } from "@/components/catalog/catalogue-view";
import { getCatalogFor } from "@/lib/catalog";
import { readGarage } from "@/lib/garage-server";
import { getViewer } from "@/lib/viewer";

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  const q = (await searchParams).q;
  if (q) return { title: `Search: ${q}`, robots: { index: false } };
  return {
    title: "All Spare Parts – Toyota, Nissan, Mazda, Subaru & More",
    description: "Browse genuine and OEM-quality spare parts for Japanese and commercial vehicles in Kenya. Filter by vehicle, brand, grade and price. Same-day Nairobi delivery.",
    alternates: { canonical: "/parts" },
  };
}

export default async function PartsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const [sp, viewer, garage] = await Promise.all([searchParams, getViewer(), readGarage()]);
  const catalog = await getCatalogFor(viewer);
  const q = typeof sp.q === "string" ? sp.q : undefined;
  return (
    <CatalogueView
      catalog={catalog}
      garage={garage}
      sp={sp}
      base={{}}
      title={q ? `Results for “${q}”` : "All spare parts"}
      intro={q ? "Searched part names, brands, OEM part numbers and chassis codes." : "Genuine, OEM-equivalent and budget parts – every one checked against your vehicle before dispatch."}
      crumbs={[{ label: "Home", href: "/" }, { label: "Parts" }]}
    />
  );
}
