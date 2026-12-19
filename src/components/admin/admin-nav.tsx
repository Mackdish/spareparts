"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Car, ClipboardList, FileUp, Gauge, Inbox, Package, Users } from "lucide-react";

const items = [
  ["/admin", "Overview", Gauge], ["/admin/orders", "Orders", ClipboardList], ["/admin/products", "Products", Package],
  ["/admin/requests", "Part requests", Inbox], ["/admin/customers", "Customers & trade", Users], ["/admin/vehicles", "Vehicles", Car], ["/admin/import", "Import / export", FileUp],
] as const;

export function AdminNav({ badges }: { badges: Record<string, number> }) {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto scrollbar-none lg:flex-col">
      {items.map(([href, label, Icon]) => {
        const active = href === "/admin" ? path === "/admin" : path.startsWith(href);
        return (
          <Link key={href} href={href} className={`flex shrink-0 items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm font-medium transition ${active ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white"}`}>
            <Icon className="size-[18px]" />{label}
            {badges[href] ? <span className="ml-auto rounded-full bg-brand px-1.5 text-[11px] font-bold text-white">{badges[href]}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
