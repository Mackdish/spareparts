"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Minus, Plus, ShoppingBag, Zap } from "lucide-react";
import { useCart } from "@/components/cart/cart-context";
import { WhatsAppIcon } from "@/components/layout/whatsapp-float";
import { SITE } from "@/lib/config";
import { formatKES, whatsappLink } from "@/lib/format";
import type { CartPayload } from "./add-to-cart-button";

export function QtyStepper({ value, onChange, max = 99, small = false }: { value: number; onChange: (n: number) => void; max?: number; small?: boolean }) {
  const h = small ? "h-10" : "h-12";
  return (
    <div className={`inline-flex ${h} items-center rounded-[12px] border border-line bg-elevated`}>
      <button type="button" aria-label="Decrease quantity" onClick={() => onChange(Math.max(1, value - 1))} className={`grid ${h} w-10 place-items-center text-muted hover:text-fg disabled:opacity-30`} disabled={value <= 1}><Minus className="size-4" /></button>
      <input aria-label="Quantity" inputMode="numeric" value={value} onChange={(e) => { const n = parseInt(e.target.value.replace(/\D/g, "")) || 1; onChange(Math.min(max, Math.max(1, n))); }} className="w-9 bg-transparent text-center font-semibold outline-none" />
      <button type="button" aria-label="Increase quantity" onClick={() => onChange(Math.min(max, value + 1))} className={`grid ${h} w-10 place-items-center text-muted hover:text-fg disabled:opacity-30`} disabled={value >= max}><Plus className="size-4" /></button>
    </div>
  );
}

export function ProductActions({ item, stock, vehicle }: { item: CartPayload; stock: number; vehicle?: string }) {
  const { add } = useCart();
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const out = stock <= 0;
  const max = Math.max(1, Math.min(99, stock));
  const wa = whatsappLink(
    SITE.whatsapp,
    `Hi Clean Spares, I'd like to order:\n• ${item.name}\n• Part no: ${item.part_number}\n• Qty: ${qty}\n• Price: ${formatKES(item.price * qty)}${vehicle ? `\n• Vehicle: ${vehicle}` : ""}\n${typeof window !== "undefined" ? location.href : ""}`,
  );
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <QtyStepper value={qty} onChange={setQty} max={max} />
        <button disabled={out} onClick={() => add(item, qty)} className="btn-dark flex-1"><ShoppingBag className="size-4" /> Add to cart</button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <button disabled={out} onClick={() => { add(item, qty, { silent: true }); router.push("/checkout"); }} className="btn-primary"><Zap className="size-4" /> Buy now</button>
        <a href={wa} target="_blank" rel="noopener" className="btn-whatsapp"><WhatsAppIcon className="size-5" /> <span className="hidden sm:inline">Order on</span> WhatsApp</a>
      </div>
      {/* mobile sticky bar */}
      <div className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 p-3 backdrop-blur lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1"><p className="truncate text-xs text-muted">{item.name}</p><p className="font-display text-lg font-extrabold">{formatKES(item.price)}</p></div>
          <button disabled={out} onClick={() => add(item, qty)} className="btn-primary h-11 px-4"><ShoppingBag className="size-4" /> Add</button>
        </div>
      </div>
    </>
  );
}
