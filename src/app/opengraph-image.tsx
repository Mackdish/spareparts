import { ImageResponse } from "next/og";
import { OG_SIZE, OgFrame, OgLogo, svgDataUri } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Clean Spares – genuine spare parts in Nairobi";

export default async function OG() {
  const [disc, shock] = await Promise.all([svgDataUri("/parts/brake-disc.svg"), svgDataUri("/parts/shock.svg")]);
  return new ImageResponse(
    <OgFrame>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 70, width: 720 }}>
        <OgLogo />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 76, fontWeight: 900, lineHeight: 1, letterSpacing: -3 }}>The right part.</div>
          <div style={{ fontSize: 76, fontWeight: 900, lineHeight: 1.05, letterSpacing: -3, color: "#C8102E" }}>First time.</div>
          <div style={{ marginTop: 24, fontSize: 28, color: "rgba(255,255,255,.7)" }}>Genuine & OEM parts for Japanese and commercial vehicles · M-Pesa · Same-day Nairobi delivery</div>
        </div>
      </div>
      {disc && <img src={disc} width={380} height={380} style={{ position: "absolute", right: 150, top: 70 }} />}
      {shock && <img src={shock} width={320} height={320} style={{ position: "absolute", right: 10, top: 230 }} />}
    </OgFrame>,
    size,
  );
}
