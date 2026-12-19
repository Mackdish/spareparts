import { NextResponse } from "next/server";
import { getCatalogFor, queryProducts } from "@/lib/catalog";
import { fitStatus } from "@/lib/garage";
import { readGarage } from "@/lib/garage-server";
import { effectivePrice } from "@/lib/pricing";
import { getViewer } from "@/lib/viewer";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.slice(0, 80) ?? "";
  if (q.trim().length < 2) return NextResponse.json({ hits: [] });
  const [viewer, garage] = await Promise.all([getViewer(), readGarage()]);
  const catalog = await getCatalogFor(viewer);
  const hits = queryProducts(catalog, { q }, garage).slice(0, 6).map((p) => ({
    slug: p.slug, name: p.name, part_number: p.part_number, price: effectivePrice(p), image: p.images[0], fit: fitStatus(p, garage),
  }));
  return NextResponse.json({ hits });
}
