import { formatKES } from "@/lib/format";
import type { Product } from "@/lib/types";

export function Price({ product, size = "md" }: { product: Pick<Product, "price" | "trade_price" | "compare_at_price">; size?: "md" | "lg" }) {
  const trade = product.trade_price != null;
  const now = trade ? product.trade_price! : product.price;
  const was = trade ? product.price : product.compare_at_price;
  const big = size === "lg";
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className={`font-display font-extrabold tracking-tight ${big ? "text-3xl" : "text-[17px]"}`}>{formatKES(now)}</span>
      {was != null && was > now && <span className={`text-muted line-through ${big ? "text-base" : "text-xs"}`}>{formatKES(was)}</span>}
      {trade && <span className="chip bg-sun px-1.5 py-0.5 text-[10px] text-graphite">TRADE</span>}
    </div>
  );
}
