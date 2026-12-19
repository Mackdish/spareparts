import type { Product } from "./types";
/** Price the viewer actually pays (trade price when present). */
export const effectivePrice = (p: Pick<Product, "price" | "trade_price">) => (p.trade_price != null ? p.trade_price : p.price);
