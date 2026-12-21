export const dynamic = "force-dynamic";

import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/catalog";
import { SITE } from "@/lib/config";
import { slugify } from "@/lib/format";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const c = await getCatalog();
  const u = (p: string) => `${SITE.url}${p}`;
  const now = new Date();
  const pages = ["", "/parts", "/request-part", "/trade", "/about", "/contact", "/faqs", "/returns", "/track"].map((p) => ({ url: u(p), lastModified: now, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.6 }));
  const cats = c.categories.map((x) => ({ url: u(`/parts/${x.slug}`), lastModified: now, priority: 0.8 }));
  const models = [...new Map(c.vehicles.map((v) => [`${slugify(v.make)}/${slugify(v.model)}`, v])).keys()];
  const makes = [...new Set(c.vehicles.map((v) => slugify(v.make)))].map((m) => ({ url: u(`/parts/${m}`), lastModified: now, priority: 0.7 }));
  const modelPages = models.flatMap((m) => [{ url: u(`/parts/${m}`), lastModified: now, priority: 0.8 }, ...c.categories.map((x) => ({ url: u(`/parts/${m}/${x.slug}`), lastModified: now, priority: 0.6 }))]);
  const products = c.products.map((p) => ({ url: u(`/product/${p.slug}`), lastModified: new Date(p.created_at), priority: 0.9 }));
  return [...pages, ...cats, ...makes, ...modelPages, ...products];
}
