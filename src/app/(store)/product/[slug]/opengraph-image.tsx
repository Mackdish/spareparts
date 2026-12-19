import { ImageResponse } from "next/og";
import { getCatalog, lookups } from "@/lib/catalog";
import { GRADE_LABEL } from "@/lib/config";
import { formatKES } from "@/lib/format";
import { OG_SIZE, OgFrame, OgLogo, svgDataUri } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Product image";

export default async function ProductOG({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = await getCatalog();
  const p = c.products.find((x) => x.slug === slug);
  if (!p) return new ImageResponse(<OgFrame><div style={{ display: "flex", padding: 70 }}><OgLogo /></div></OgFrame>, size);
  const brand = lookups(c).brand(p.brand_id)?.name ?? "";
  const img = p.images[0]?.startsWith("/") ? await svgDataUri(p.images[0]) : p.images[0];
  return new ImageResponse(
    <OgFrame>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, width: 700 }}>
        <OgLogo />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", gap: 12 }}>
            <div style={{ background: "#FFD84A", color: "#141414", padding: "6px 14px", borderRadius: 999, fontSize: 22, fontWeight: 800 }}>{GRADE_LABEL[p.grade]}</div>
            <div style={{ border: "2px solid rgba(255,255,255,.25)", padding: "6px 14px", borderRadius: 999, fontSize: 22 }}>{p.part_number}</div>
          </div>
          <div style={{ marginTop: 18, fontSize: 24, color: "rgba(255,255,255,.6)", textTransform: "uppercase", letterSpacing: 3 }}>{brand}</div>
          <div style={{ marginTop: 6, fontSize: 54, fontWeight: 900, lineHeight: 1.05, letterSpacing: -2 }}>{p.name}</div>
          <div style={{ marginTop: 22, fontSize: 56, fontWeight: 900, color: "#FFD84A" }}>{formatKES(p.price)}</div>
        </div>
      </div>
      <div style={{ position: "absolute", right: 60, top: 95, width: 440, height: 440, borderRadius: 32, background: "#f2f2f1", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {img && <img src={img} width={360} height={360} />}
      </div>
    </OgFrame>,
    size,
  );
}
