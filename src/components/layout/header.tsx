"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Car, ChevronDown, LayoutDashboard, Menu, Phone, ShoppingBag, User, X } from "lucide-react";
import { useCart } from "@/components/cart/cart-context";
import { useGarage } from "@/components/garage/garage-context";
import { SITE } from "@/lib/config";
import { Logo } from "./logo";
import { SearchBar } from "./search-bar";
import { ThemeToggle } from "./theme-toggle";

const NAV = [
  ["Filters & Oils", "filters-oils"], ["Brakes", "brakes"], ["Suspension", "suspension-steering"], ["Engine", "engine-parts"],
  ["Electrical", "electrical-batteries"], ["Cooling", "cooling"], ["Body & Lighting", "body-lighting"], ["Tyres", "tyres-wheels"], ["Accessories", "accessories"],
] as const;

function GarageButton({ compact = false }: { compact?: boolean }) {
  const { garage, setOpen } = useGarage();
  return (
    <button onClick={() => setOpen(true)} className={`group flex min-w-0 items-center gap-2 rounded-full border transition ${garage ? "border-brand/40 bg-brand-50 dark:bg-brand/10" : "border-line bg-surface hover:border-fg/30"} ${compact ? "h-10 w-full px-3" : "h-11 px-3.5"}`}>
      <Car className={`size-[18px] shrink-0 ${garage ? "text-brand" : "text-muted"}`} />
      <span className="min-w-0 text-left leading-tight">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-muted">My Garage</span>
        <span className="block truncate text-[13px] font-semibold">{garage ? `${garage.make} ${garage.model} ${garage.year}` : "Select vehicle"}</span>
      </span>
      <ChevronDown className="ml-auto size-4 shrink-0 text-muted" />
    </button>
  );
}

export function Header({ signedIn, isAdmin, isTrade }: { signedIn: boolean; isAdmin: boolean; isTrade: boolean }) {
  const { count, ready } = useCart();
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const path = usePathname();
  useEffect(() => setMenu(false), [path]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <>
      <div className="no-print bg-graphite text-white">
        <div className="container-x flex h-9 items-center justify-between text-xs">
          <p className="truncate"><span className="text-sun">●</span> Same-day delivery in Nairobi · Countrywide courier · Pay with M-Pesa</p>
          <a href={`tel:${SITE.phone.replace(/\s/g, "")}`} className="hidden items-center gap-1.5 font-semibold sm:flex"><Phone className="size-3.5" />{SITE.phone}</a>
        </div>
      </div>
      <header className={`no-print sticky top-0 z-40 border-b bg-bg/90 backdrop-blur-xl transition ${scrolled ? "border-line shadow-[0_8px_24px_-18px_rgba(0,0,0,.35)]" : "border-transparent"}`}>
        <div className="container-x flex h-16 items-center gap-3 lg:gap-5">
          <button className="-ml-2 grid size-10 place-items-center rounded-full hover:bg-surface lg:hidden" aria-label="Menu" onClick={() => setMenu(true)}><Menu className="size-5" /></button>
          <Logo />
          <div className="hidden flex-1 md:block"><SearchBar /></div>
          <div className="hidden lg:block"><GarageButton /></div>
          <div className="ml-auto flex items-center gap-0.5 md:ml-0">
            <ThemeToggle className="hidden sm:grid" />
            {isAdmin && <Link href="/admin" aria-label="Admin" className="hidden size-10 place-items-center rounded-full hover:bg-surface sm:grid"><LayoutDashboard className="size-5" /></Link>}
            <Link href="/account" aria-label="Account" className="relative grid size-10 place-items-center rounded-full hover:bg-surface">
              <User className="size-5" />
              {isTrade && <span className="absolute -bottom-0.5 rounded bg-sun px-1 text-[9px] font-black text-graphite">TRADE</span>}
            </Link>
            <Link href="/cart" aria-label={`Cart, ${count} items`} className="relative grid size-10 place-items-center rounded-full hover:bg-surface">
              <ShoppingBag className="size-5" />
              {ready && count > 0 && <span className="absolute right-0.5 top-0.5 grid min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[11px] font-bold leading-[18px] text-white">{count}</span>}
            </Link>
          </div>
        </div>
        <div className="container-x flex gap-2 pb-3 md:hidden">
          <div className="min-w-0 flex-[1.2]"><SearchBar /></div>
        </div>
        <div className="container-x pb-3 lg:hidden"><GarageButton compact /></div>
        <nav className="hidden border-t border-line lg:block" aria-label="Categories">
          <div className="container-x flex h-11 items-center gap-6 overflow-x-auto text-sm font-medium scrollbar-none">
            <Link href="/parts" className={`shrink-0 ${path === "/parts" ? "text-brand" : "hover:text-brand"}`}>All parts</Link>
            {NAV.map(([label, slug]) => (
              <Link key={slug} href={`/parts/${slug}`} className={`shrink-0 transition ${path.startsWith(`/parts/${slug}`) ? "text-brand" : "text-fg/80 hover:text-brand"}`}>{label}</Link>
            ))}
            <Link href="/request-part" className="ml-auto shrink-0 font-semibold text-brand">Can&apos;t find a part?</Link>
            <Link href="/trade" className="shrink-0 hover:text-brand">Trade accounts</Link>
          </div>
        </nav>
      </header>

      {menu && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true">
          <button aria-label="Close menu" className="absolute inset-0 animate-fade-in bg-black/50" onClick={() => setMenu(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col overflow-y-auto bg-bg shadow-2xl" style={{ animation: "fade-in .2s" }}>
            <div className="flex h-16 items-center justify-between border-b border-line px-4">
              <Logo />
              <button aria-label="Close" onClick={() => setMenu(false)} className="grid size-10 place-items-center rounded-full hover:bg-surface"><X className="size-5" /></button>
            </div>
            <div className="p-4"><GarageButton compact /></div>
            <p className="px-4 pb-1 text-xs font-bold uppercase tracking-wider text-muted">Shop by category</p>
            <ul className="px-2">
              <li><Link href="/parts" className="block rounded-lg px-3 py-3 font-semibold hover:bg-surface">All parts</Link></li>
              {NAV.map(([label, slug]) => <li key={slug}><Link href={`/parts/${slug}`} className="block rounded-lg px-3 py-3 hover:bg-surface">{label}</Link></li>)}
            </ul>
            <div className="my-3 border-t border-line" />
            <ul className="px-2 text-[15px]">
              {[["Request a part", "/request-part"], ["Track order", "/track"], ["Trade accounts", "/trade"], [signedIn ? "My account" : "Sign in", "/account"], ["Contact us", "/contact"], ["FAQs", "/faqs"], ...(isAdmin ? [["Admin dashboard", "/admin"]] : [])].map(([l, h]) => (
                <li key={h}><Link href={h} className="block rounded-lg px-3 py-3 hover:bg-surface">{l}</Link></li>
              ))}
            </ul>
            <div className="mt-auto flex items-center justify-between border-t border-line p-4 text-sm"><span className="text-muted">Appearance</span><ThemeToggle /></div>
          </div>
        </div>
      )}
    </>
  );
}
