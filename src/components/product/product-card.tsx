import Link from "next/link";
import { effectivePrice } from "@/lib/pricing";
import type { FitStatus } from "@/lib/garage";
import type { GarageVehicle, Product } from "@/lib/types";
import { AddToCartIcon } from "./add-to-cart-button";
import { FitBadge, GradeBadge } from "./badges";
import { Price } from "./price";

export function ProductCard({ product: p, brand, fit, garage, priority = false }: { product: Product; brand?: string; fit: FitStatus; garage: GarageVehicle | null; priority?: boolean }) {
  const onSale = p.trade_price == null && p.compare_at_price != null && p.compare_at_price > p.price;
  const out = p.stock_qty <= 0;
  return (
    <Link href={`/product/${p.slug}`} className="group flex flex-col overflow-hidden rounded-[12px] border border-line bg-elevated transition duration-300 hover:-translate-y-0.5 hover:border-fg/20 hover:shadow-[0_18px_40px_-24px_rgba(0,0,0,.45)]">
      <div className="relative aspect-square bg-well">
        <img
          src={p.images[0] ?? "/parts/oil-filter.svg"}
          alt={p.name}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          width={400}
          height={400}
          className={`size-full object-contain p-5 transition duration-500 group-hover:scale-[1.04] ${out ? "opacity-50 grayscale" : ""}`}
        />
        <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
          <GradeBadge grade={p.grade} className="text-[10px] sm:text-xs" />
        </div>
        <div className="absolute right-2 top-2 flex flex-col items-end gap-1">
          {onSale && <span className="chip bg-sun text-[10px] text-graphite sm:text-xs">-{Math.round((1 - p.price / p.compare_at_price!) * 100)}%</span>}
          {!out && p.stock_qty > p.low_stock_threshold && <span className="chip bg-white/90 text-[10px] text-graphite ring-1 ring-black/5 sm:text-xs"><span className="size-1.5 rounded-full bg-emerald-500" />In stock</span>}
          {!out && p.stock_qty <= p.low_stock_threshold && <span className="chip bg-sun/90 text-[10px] text-graphite sm:text-xs">Only {p.stock_qty} left</span>}
          {out && <span className="chip bg-graphite text-[10px] text-white sm:text-xs">Out of stock</span>}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3 sm:p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{brand}</p>
        <h3 className="line-clamp-2 font-sans text-[14px] font-semibold leading-snug sm:text-[15px]">{p.name}</h3>
        <p className="font-mono text-[11px] text-muted">{p.part_number}</p>
        <FitBadge status={fit} garage={garage} />
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <Price product={p} />
          <AddToCartIcon disabled={out} item={{ productId: p.id, slug: p.slug, name: p.name, part_number: p.part_number, image: p.images[0] ?? "", price: effectivePrice(p) }} />
        </div>
      </div>
    </Link>
  );
}
