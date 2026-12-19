"use client";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { useCart } from "@/components/cart/cart-context";
import type { CartPayload } from "@/components/product/add-to-cart-button";

export function ReorderButton({ items }: { items: (CartPayload & { quantity: number })[] }) {
  const { add } = useCart();
  const router = useRouter();
  if (!items.length) return null;
  return (
    <button onClick={() => { items.forEach(({ quantity, ...i }) => add(i, quantity, { silent: true })); router.push("/cart"); }} className="btn-outline btn-sm">
      <RotateCcw className="size-4" /> Reorder
    </button>
  );
}
