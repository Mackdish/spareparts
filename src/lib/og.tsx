import { readFile } from "node:fs/promises";
import path from "node:path";

export const OG_SIZE = { width: 1200, height: 630 };

export async function svgDataUri(publicPath: string) {
  try {
    const buf = await readFile(path.join(process.cwd(), "public", publicPath.replace(/^\//, "")));
    return `data:image/svg+xml;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

export function OgFrame({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#141414", color: "white", position: "relative", fontFamily: "sans-serif" }}>
      <div style={{ position: "absolute", right: -160, top: -160, width: 560, height: 560, borderRadius: 9999, background: "rgba(200,16,46,.35)", filter: "blur(60px)" }} />
      <div style={{ position: "absolute", left: 0, bottom: 0, width: "100%", height: 14, background: "#C8102E", display: "flex" }} />
      {children}
    </div>
  );
}

export function OgLogo() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <div style={{ width: 52, height: 52, borderRadius: 14, background: "#C8102E", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, fontWeight: 900 }}>CS</div>
      <div style={{ display: "flex", fontSize: 30, fontWeight: 900, letterSpacing: -1 }}>CLEAN<span style={{ color: "#C8102E" }}>SPARES</span></div>
    </div>
  );
}
