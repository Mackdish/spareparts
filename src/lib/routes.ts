import { slugify } from "./format";
import type { Catalog } from "./types";

export interface PartsRoute { category?: Catalog["categories"][number]; make?: string; model?: string; term?: { slug: string; label: string; q: string } }

/** Resolves /parts/[...slug] → category / make / model. Supports:
 *  /parts/brake-pads · /parts/toyota · /parts/toyota/fielder · /parts/toyota/fielder/brakes */
export function resolvePartsPath(catalog: Catalog, segments: string[]): PartsRoute | null {
  const cats = new Map(catalog.categories.map((c) => [c.slug, c]));
  const makeName = (s: string) => catalog.vehicles.find((v) => slugify(v.make) === s)?.make;
  const modelName = (make: string, s: string) => catalog.vehicles.find((v) => v.make === make && slugify(v.model) === s)?.model;
  const [a, b, c] = segments.map((s) => s.toLowerCase());
  const isTerm = (s: string) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) && s.length <= 40;
  const termOf = (s: string) => ({ slug: s, label: s.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" "), q: s.replace(/-/g, " ") });
  if (segments.length === 1 && cats.has(a)) return { category: cats.get(a)! };
  const make = a ? makeName(a) : undefined;
  if (!make && segments.length === 1 && isTerm(a)) return { term: termOf(a) }; // e.g. /parts/brake-pads
  if (!make || segments.length > 3) return null;
  if (segments.length === 1) return { make };
  const model = modelName(make, b);
  if (!model) return null;
  if (segments.length === 2) return { make, model };
  if (cats.has(c)) return { make, model, category: cats.get(c)! };
  if (isTerm(c)) return { make, model, term: termOf(c) }; // e.g. /parts/toyota/fielder/brake-pads
  return null;
}

/** Popular part types used for SEO landing links, e.g. /parts/toyota/fielder/brake-pads */
export const PART_TERMS = ["brake-pads", "brake-discs", "oil-filter", "air-filter", "spark-plugs", "shock-absorbers", "stabilizer-link", "battery", "radiator", "water-pump", "engine-mount", "tyres"];
