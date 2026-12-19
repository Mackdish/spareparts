import { getCatalog, lookups } from "@/lib/catalog";
import { GRADE_LABEL } from "@/lib/config";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Packaging illustration with brand + part number – a second gallery view until real photos are uploaded. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const catalog = await getCatalog();
  const p = catalog.products.find((x) => x.slug === slug.replace(/\.svg$/, ""));
  if (!p) return new Response("Not found", { status: 404 });
  const brand = esc((lookups(catalog).brand(p.brand_id)?.name ?? "").toUpperCase());
  const accent = p.grade === "genuine" ? "#C8102E" : p.grade === "oem" ? "#141414" : "#5d6066";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
<ellipse cx="200" cy="345" rx="150" ry="16" fill="#000" opacity=".12"/>
<path d="M70 130 L200 90 L330 130 L330 300 L200 340 L70 300Z" fill="#fff"/>
<path d="M200 170 L330 130 L330 300 L200 340Z" fill="#ececea"/>
<path d="M70 130 L200 90 L330 130 L200 170Z" fill="#f7f7f6"/>
<path d="M70 130 L200 170 L200 340 L70 300Z" fill="#fff"/>
<path d="M70 230 L200 270 L200 300 L70 260Z" fill="${accent}"/>
<path d="M200 270 L330 230 L330 260 L200 300Z" fill="${accent}" opacity=".85"/>
<g transform="matrix(1 .3077 0 1 0 0)">
<text x="84" y="160" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="${brand.length > 12 ? 13 : 17}" fill="#141414">${brand}</text>
<text x="84" y="186" font-family="Menlo,monospace" font-size="12" fill="#5d6066">${esc(p.part_number)}</text>
<text x="84" y="208" font-family="Arial,Helvetica,sans-serif" font-size="10" font-weight="700" fill="${accent}">${esc(GRADE_LABEL[p.grade].toUpperCase())}</text>
</g>
<image href="${p.images[0]}" x="215" y="150" width="105" height="105"/>
</svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
