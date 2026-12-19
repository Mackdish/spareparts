"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, Loader2, ShoppingBag, Tag, Trash2, Truck } from "lucide-react";
import { useCart } from "@/components/cart/cart-context";
import { QtyStepper } from "@/components/product/product-actions";
import { DELIVERY } from "@/lib/config";
import { formatKES } from "@/lib/format";
import type { DeliveryMethod } from "@/lib/types";
import { PROMO_KEY, useQuote } from "./use-quote";

export function CartView() {
  const { items, ready, setQty, remove } = useCart();
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState("");
  const [delivery, setDelivery] = useState<DeliveryMethod>("boda");
  useEffect(() => { const p = localStorage.getItem(PROMO_KEY) || ""; setPromo(p); setPromoInput(p); }, []);
  const { quote, loading } = useQuote(promo, delivery);

  const applyPromo = (e: React.FormEvent) => { e.preventDefault(); const c = promoInput.trim().toUpperCase(); setPromo(c); localStorage.setItem(PROMO_KEY, c); };
  const clearPromo = () => { setPromo(""); setPromoInput(""); localStorage.removeItem(PROMO_KEY); };

  if (!ready) return <div className="container-x py-20 text-center"><Loader2 className="mx-auto size-6 animate-spin text-muted" /></div>;
  if (!items.length)
    return (
      <div className="container-x flex flex-col items-center py-20 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-surface"><ShoppingBag className="size-7 text-muted" /></span>
        <h1 className="mt-4 text-2xl font-black">Your cart is empty</h1>
        <p className="mt-1 text-muted">Find the right part for your vehicle in seconds.</p>
        <Link href="/parts" className="btn-primary mt-6">Shop parts <ArrowRight className="size-4" /></Link>
      </div>
    );

  const lineFor = (id: string) => quote?.lines.find((l) => l.productId === id);
  const hasIssue = quote?.lines.some((l) => !l.available);

  return (
    <div className="container-x py-6 sm:py-10">
      <h1 className="text-2xl font-black sm:text-4xl">Your cart</h1>
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px] lg:gap-10">
        <ul className="divide-y divide-line rounded-[12px] border border-line">
          {items.map((i) => {
            const l = lineFor(i.productId);
            const unit = l?.unit_price ?? i.price;
            return (
              <li key={i.productId} className="flex gap-3 p-3 sm:gap-4 sm:p-4">
                <Link href={`/product/${i.slug}`} className="grid size-20 shrink-0 place-items-center rounded-[10px] bg-well sm:size-24"><img src={i.image} alt="" className="size-16 sm:size-20" /></Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex gap-2">
                    <div className="min-w-0 flex-1">
                      <Link href={`/product/${i.slug}`} className="line-clamp-2 text-sm font-semibold hover:text-brand sm:text-base">{i.name}</Link>
                      <p className="font-mono text-xs text-muted">{i.part_number}</p>
                    </div>
                    <button onClick={() => remove(i.productId)} aria-label={`Remove ${i.name}`} className="self-start p-1.5 text-muted hover:text-brand"><Trash2 className="size-4" /></button>
                  </div>
                  {l && !l.available && <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-amber-600"><AlertTriangle className="size-3.5" /> Only {l.stock} in stock</p>}
                  <div className="mt-auto flex items-end justify-between gap-2 pt-2">
                    <QtyStepper small value={i.quantity} onChange={(n) => setQty(i.productId, n)} max={Math.max(1, Math.min(99, l?.stock ?? 99))} />
                    <div className="text-right">
                      <p className="font-display font-extrabold">{formatKES(unit * i.quantity)}</p>
                      {i.quantity > 1 && <p className="text-xs text-muted">{formatKES(unit)} each</p>}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <aside className="lg:sticky lg:top-32 lg:self-start">
          <div className="card p-5">
            <h2 className="text-lg font-extrabold">Order summary</h2>
            <form onSubmit={applyPromo} className="mt-4 flex gap-2">
              <div className="relative flex-1">
                <Tag className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <input value={promoInput} onChange={(e) => setPromoInput(e.target.value)} placeholder="Promo code" className="field h-11 pl-9 uppercase" aria-label="Promo code" />
              </div>
              <button className="btn-outline btn-sm h-11">Apply</button>
            </form>
            {quote?.promo && (
              <p className={`mt-2 text-xs font-semibold ${quote.promo.valid ? "text-emerald-600" : "text-brand"}`}>
                {quote.promo.code}: {quote.promo.message} <button onClick={clearPromo} className="ml-1 underline">Remove</button>
              </p>
            )}

            <label className="mt-5 block">
              <span className="label flex items-center gap-1.5"><Truck className="size-4" /> Delivery estimate</span>
              <select value={delivery} onChange={(e) => setDelivery(e.target.value as DeliveryMethod)} className="field h-11 text-sm">
                {(Object.keys(DELIVERY) as DeliveryMethod[]).map((k) => <option key={k} value={k}>{DELIVERY[k].label} – {DELIVERY[k].fee ? formatKES(DELIVERY[k].fee) : "Free"} ({DELIVERY[k].eta})</option>)}
              </select>
            </label>

            <dl className="mt-5 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="font-semibold">{quote ? formatKES(quote.subtotal) : "…"}</dd></div>
              {quote && quote.discount > 0 && <div className="flex justify-between text-emerald-600"><dt>Discount</dt><dd className="font-semibold">−{formatKES(quote.discount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd className="font-semibold">{quote ? (quote.delivery_fee ? formatKES(quote.delivery_fee) : "Free") : "…"}</dd></div>
              <div className="flex justify-between border-t border-line pt-3 text-base"><dt className="font-bold">Total</dt><dd className="font-display text-xl font-black">{loading && !quote ? <Loader2 className="size-4 animate-spin" /> : quote ? formatKES(quote.total) : "–"}</dd></div>
            </dl>
            <Link href="/checkout" aria-disabled={hasIssue} className={`btn-primary mt-5 w-full ${hasIssue ? "pointer-events-none opacity-50" : ""}`}>Checkout <ArrowRight className="size-4" /></Link>
            <p className="mt-3 text-center text-xs text-muted">Guest checkout · M-Pesa or pay on delivery (Nairobi)</p>
          </div>
          <Link href="/parts" className="mt-4 block text-center text-sm font-semibold text-muted hover:text-fg">← Continue shopping</Link>
        </aside>
      </div>
    </div>
  );
}
