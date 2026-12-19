"use client";
import { useEffect, useState } from "react";
import { useCart } from "@/components/cart/cart-context";
import type { Quote } from "@/lib/orders";
import type { DeliveryMethod } from "@/lib/types";

export function useQuote(promo: string, delivery?: DeliveryMethod) {
  const { items, ready } = useCart();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(true);
  const key = JSON.stringify(items.map((i) => [i.productId, i.quantity])) + promo + (delivery ?? "");
  useEffect(() => {
    if (!ready) return;
    if (!items.length) { setQuote(null); setLoading(false); return; }
    const ctrl = new AbortController();
    setLoading(true);
    fetch("/api/cart/quote", { method: "POST", signal: ctrl.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })), promo, delivery }) })
      .then((r) => r.json()).then((q) => { setQuote(q); setLoading(false); }).catch(() => {});
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);
  return { quote, loading };
}

export const PROMO_KEY = "cs_promo";
