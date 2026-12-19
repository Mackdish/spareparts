import type { Metadata } from "next";
import { BadgePercent, Boxes, FileText, Truck } from "lucide-react";
import { toggleDemoTrade } from "@/app/actions/demo";
import { TradeForm } from "@/components/forms/trade-form";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Trade Accounts for Mechanics & Garages", description: "Open a Clean Spares trade account for trade pricing, bulk ordering and priority same-day dispatch to your garage in Nairobi." };

export default async function TradePage() {
  const viewer = await getViewer();
  return (
    <>
      <section className="bg-graphite text-white">
        <div className="container-x py-12 sm:py-16">
          <p className="eyebrow text-sun">Mechanics · Garages · Fleets</p>
          <h1 className="mt-2 max-w-2xl text-3xl font-black sm:text-5xl">Trade prices. Bulk orders. Parts at your garage today.</h1>
          <p className="mt-3 max-w-xl text-white/70">A free account for businesses that keep Kenya moving. Approved accounts see trade prices on every product.</p>
        </div>
      </section>
      <div className="container-x grid grid-cols-1 gap-10 py-10 sm:py-14 lg:grid-cols-[1fr_1.2fr]">
        <div>
          <ul className="grid gap-5">
            {[[BadgePercent, "Trade pricing", "Up to 18% below retail on genuine and OEM-equivalent parts, shown automatically when you're signed in."], [Boxes, "Bulk ordering", "Order filters, pads and plugs by the box. Quantity breaks on fast-moving lines."], [Truck, "Priority dispatch", "Same-day boda delivery to your garage within Nairobi, priority courier upcountry."], [FileText, "Invoices & statements", "KRA-compliant invoices and monthly statements for your records."]].map(([Icon, t, d]) => {
              const I = Icon as typeof Truck;
              return <li key={t as string} className="flex gap-4"><span className="grid size-12 shrink-0 place-items-center rounded-[12px] bg-brand/10 text-brand"><I className="size-6" /></span><span><b className="block text-lg">{t as string}</b><span className="text-muted">{d as string}</span></span></li>;
            })}
          </ul>
          {viewer.isTrade && !viewer.demo && <p className="mt-8 rounded-[12px] bg-sun/25 p-4 font-semibold">✓ Your trade account is active – trade prices are shown across the store.</p>}
          {viewer.demo && (
            <form action={toggleDemoTrade} className="mt-8 rounded-[12px] border border-dashed border-fg/25 p-4">
              <p className="text-sm"><b>Demo preview:</b> {viewer.isTrade ? "you're browsing with trade prices." : "see how the store looks to an approved trade account."}</p>
              <button className="btn-outline btn-sm mt-3">{viewer.isTrade ? "Switch back to retail prices" : "Preview trade pricing"}</button>
            </form>
          )}
        </div>
        <TradeForm defaults={{ name: viewer.profile?.full_name ?? undefined, phone: viewer.profile?.phone ?? undefined, email: viewer.profile?.email ?? undefined }} />
      </div>
    </>
  );
}
