"use client";
import Link from "next/link";
import { useState } from "react";
import { Plus, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/cart/cart-context";
import { formatKES } from "@/lib/format";
import type { CartPayload } from "./add-to-cart-button";

export function BoughtTogether({ items }: { items: (CartPayload & { inStock: boolean })[] }) {
  const { add } = useCart();
  const [sel, setSel] = useState(() => new Set(items.filter((i) => i.inStock).map((i) => i.productId)));
  const chosen = items.filter((i) => sel.has(i.productId));
  const total = chosen.reduce((a, i) => a + i.price, 0);
  return (
    <div className="card p-4 sm:p-6">
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {items.map((i, n) => (
          <div key={i.productId} className="flex shrink-0 items-center gap-2">
            {n > 0 && <Plus className="size-4 text-muted" />}
            <Link href={`/product/${i.slug}`} className={`grid size-20 place-items-center rounded-[12px] bg-well transition sm:size-24 ${sel.has(i.productId) ? "" : "opacity-40"}`}><img src={i.image} alt={i.name} className="size-16 sm:size-20" /></Link>
          </div>
        ))}
      </div>
      <ul className="mt-3 space-y-2">
        {items.map((i, n) => (
          <li key={i.productId}>
            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <input type="checkbox" disabled={!i.inStock} checked={sel.has(i.productId)} onChange={(e) => { const s = new Set(sel); if (e.target.checked) s.add(i.productId); else s.delete(i.productId); setSel(s); }} className="mt-0.5 size-4 accent-[#C8102E]" />
              <span className="flex-1">{n === 0 && <b>This item: </b>}{i.name}{!i.inStock && <span className="text-muted"> (out of stock)</span>}</span>
              <span className="font-semibold">{formatKES(i.price)}</span>
            </label>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="text-sm">Total for {chosen.length} item{chosen.length === 1 ? "" : "s"}: <b className="font-display text-lg">{formatKES(total)}</b></p>
        <button disabled={!chosen.length} onClick={() => chosen.forEach((c, n) => add(c, 1, { silent: n < chosen.length - 1 }))} className="btn-dark btn-sm"><ShoppingBag className="size-4" /> Add {chosen.length > 1 ? "all" : ""} to cart</button>
      </div>
    </div>
  );
}
