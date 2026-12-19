"use client";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Check, X } from "lucide-react";

export interface CartItem { productId: string; slug: string; name: string; part_number: string; image: string; price: number; quantity: number }

interface CartCtx {
  items: CartItem[];
  count: number;
  ready: boolean;
  add: (item: Omit<CartItem, "quantity">, qty?: number, opts?: { silent?: boolean }) => void;
  setQty: (productId: string, qty: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
}

const Ctx = createContext<CartCtx | null>(null);
const KEY = "cs_cart_v1";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<{ name: string; image: string } | null>(null);

  useEffect(() => {
    try { setItems(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch {}
    setReady(true);
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) try { setItems(JSON.parse(e.newValue || "[]")); } catch {} };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  useEffect(() => { if (ready) localStorage.setItem(KEY, JSON.stringify(items)); }, [items, ready]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 3200); return () => clearTimeout(t); }, [toast]);

  const add = useCallback<CartCtx["add"]>((item, qty = 1, opts) => {
    setItems((prev) => {
      const found = prev.find((i) => i.productId === item.productId);
      if (found) return prev.map((i) => (i.productId === item.productId ? { ...i, ...item, quantity: Math.min(99, i.quantity + qty) } : i));
      return [...prev, { ...item, quantity: qty }];
    });
    if (!opts?.silent) setToast({ name: item.name, image: item.image });
  }, []);
  const setQty = useCallback((id: string, qty: number) => setItems((p) => p.map((i) => (i.productId === id ? { ...i, quantity: Math.max(1, Math.min(99, qty)) } : i))), []);
  const remove = useCallback((id: string) => setItems((p) => p.filter((i) => i.productId !== id)), []);
  const clear = useCallback(() => setItems([]), []);
  const value = useMemo(() => ({ items, count: items.reduce((a, i) => a + i.quantity, 0), ready, add, setQty, remove, clear }), [items, ready, add, setQty, remove, clear]);

  return (
    <Ctx.Provider value={value}>
      {children}
      {toast && (
        <div role="status" className="fixed inset-x-3 bottom-24 z-[60] mx-auto max-w-md animate-fade-up sm:bottom-6">
          <div className="flex items-center gap-3 rounded-[12px] bg-graphite p-3 pr-2 text-white shadow-2xl">
            <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-well"><img src={toast.image} alt="" className="size-10" /></span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 text-xs font-semibold text-sun"><Check className="size-3.5" /> Added to cart</p>
              <p className="truncate text-sm">{toast.name}</p>
            </div>
            <Link href="/cart" className="btn btn-sm bg-brand text-white" onClick={() => setToast(null)}>View cart</Link>
            <button aria-label="Close" onClick={() => setToast(null)} className="p-2 text-white/60 hover:text-white"><X className="size-4" /></button>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart outside CartProvider");
  return c;
}
