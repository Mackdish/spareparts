"use client";
import { Plus, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/cart/cart-context";

export interface CartPayload { productId: string; slug: string; name: string; part_number: string; image: string; price: number }

export function AddToCartIcon({ item, disabled }: { item: CartPayload; disabled?: boolean }) {
  const { add } = useCart();
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(e) => { e.preventDefault(); add(item); }}
      aria-label={`Add ${item.name} to cart`}
      className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-graphite text-white transition hover:bg-brand active:scale-95 disabled:opacity-30 dark:bg-white dark:text-graphite dark:hover:bg-brand dark:hover:text-white"
    >
      <Plus className="size-5" />
    </button>
  );
}

export function AddToCartWide({ item, disabled }: { item: CartPayload; disabled?: boolean }) {
  const { add } = useCart();
  return (
    <button type="button" disabled={disabled} onClick={() => add(item)} className="btn-dark btn-sm w-full">
      <ShoppingBag className="size-4" /> Add to cart
    </button>
  );
}
