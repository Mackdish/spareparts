import Link from "next/link";
import { ArrowRight, Camera, CheckCircle2, Wrench } from "lucide-react";
import { ProductGrid } from "@/components/catalog/product-grid";
import { VehicleSelector } from "@/components/garage/vehicle-selector";
import { TrustStrip } from "@/components/home/trust-strip";
import { WhatsAppIcon } from "@/components/layout/whatsapp-float";
import { getCatalogFor, makesAndModels, queryProducts } from "@/lib/catalog";
import { SITE } from "@/lib/config";
import { slugify, whatsappLink } from "@/lib/format";
import { readGarage } from "@/lib/garage-server";
import { getViewer } from "@/lib/viewer";

export default async function HomePage() {
  const [viewer, garage] = await Promise.all([getViewer(), readGarage()]);
  const catalog = await getCatalogFor(viewer);
  const best = queryProducts(catalog, { sort: "popular", fitOnly: !!garage }, garage).slice(0, 8);
  const fresh = queryProducts(catalog, { sort: "newest" }, null).slice(0, 4);
  const makes = makesAndModels(catalog);
  const popularModels = ["Probox", "Fielder", "Vitz", "Premio", "Note", "X-Trail", "Demio", "Forester"];

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-graphite text-white">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -right-40 -top-40 size-[520px] rounded-full bg-brand/25 blur-[120px]" />
          <div className="absolute -bottom-24 left-1/3 h-48 w-[70%] -rotate-6 bg-gradient-to-r from-transparent via-white/[.04] to-transparent" />
          <svg className="absolute inset-0 size-full opacity-[.07]" aria-hidden>
            <defs><pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0v32" fill="none" stroke="white" strokeWidth=".6" /></pattern></defs>
            <rect width="100%" height="100%" fill="url(#grid)" />
          </svg>
        </div>
        <div className="container-x relative grid grid-cols-1 items-center gap-10 py-10 sm:py-14 lg:grid-cols-[1.25fr_1fr] lg:py-20">
          <div className="animate-fade-up">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-white/80">
              <span className="size-1.5 rounded-full bg-sun" /> Nairobi&apos;s trusted parts specialists
            </p>
            <h1 className="mt-4 text-[38px] font-black leading-[1.02] sm:text-5xl lg:text-[64px]">
              The right part.<br /><span className="text-brand">First time.</span>
            </h1>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-white/70 sm:text-lg">
              Genuine and OEM-quality spares for Toyota, Nissan, Mazda, Subaru, Honda, Mitsubishi and Isuzu – matched to your exact vehicle.
            </p>
          </div>
          <div aria-hidden className="relative hidden h-72 lg:block">
            <img src="/parts/brake-disc.svg" alt="" className="absolute right-24 top-0 size-64 animate-fade-up drop-shadow-2xl" />
            <img src="/parts/shock.svg" alt="" className="absolute right-0 top-10 size-56 animate-fade-up drop-shadow-2xl [animation-delay:.1s]" />
            <img src="/parts/spark-plug.svg" alt="" className="absolute bottom-0 right-56 size-40 animate-fade-up drop-shadow-2xl [animation-delay:.2s]" />
          </div>

          <div className="animate-fade-up lg:col-span-2 [animation-delay:.08s]">
            <div className="rounded-[16px] bg-bg p-4 text-fg ring-1 ring-transparent dark:bg-elevated dark:ring-white/10 shadow-[0_30px_60px_-30px_rgba(0,0,0,.6)] sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold sm:text-xl">Shop by vehicle</h2>
                <p className="text-xs text-muted">Know your chassis number? Search it above, e.g. <span className="font-mono font-semibold text-fg">NZE141</span></p>
              </div>
              <VehicleSelector />
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
                <span className="shrink-0 self-center text-xs font-semibold text-muted">Popular:</span>
                {popularModels.map((m) => {
                  const make = makes.find((x) => x.models.includes(m))?.make;
                  return make ? (
                    <Link key={m} href={`/parts/${slugify(make)}/${slugify(m)}`} className="shrink-0 rounded-full border border-line px-3 py-1.5 text-xs font-semibold transition hover:border-brand hover:text-brand">{m}</Link>
                  ) : null;
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="container-x -mt-px py-8 sm:py-10"><TrustStrip /></div>

      {/* CATEGORIES */}
      <section className="container-x py-6 sm:py-10">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div><p className="eyebrow">Categories</p><h2 className="mt-1 text-2xl font-extrabold sm:text-3xl">Shop by category</h2></div>
          <Link href="/parts" className="hidden items-center gap-1 text-sm font-semibold hover:text-brand sm:flex">All parts <ArrowRight className="size-4" /></Link>
        </div>
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4 lg:grid-cols-9">
          {catalog.categories.map((c) => (
            <Link key={c.id} href={`/parts/${c.slug}`} className="group flex flex-col items-center rounded-[12px] border border-line bg-elevated p-2.5 text-center transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-lg sm:p-3">
              <span className="grid aspect-square w-full place-items-center rounded-[10px] bg-well">
                <img src={c.image ?? ""} alt="" loading="lazy" className="size-[70%] transition duration-500 group-hover:scale-110" />
              </span>
              <span className="mt-2 text-[12px] font-semibold leading-tight sm:text-[13px]">{c.name}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* MAKES */}
      <section className="container-x py-6 sm:py-10">
        <div className="mb-5"><p className="eyebrow">Brands</p><h2 className="mt-1 text-2xl font-extrabold sm:text-3xl">Shop by make</h2></div>
        <div className="flex gap-2.5 overflow-x-auto pb-2 scrollbar-none sm:grid sm:grid-cols-4 lg:grid-cols-7">
          {makes.map(({ make, models }) => (
            <Link key={make} href={`/parts/${slugify(make)}`} className="group flex h-24 w-36 shrink-0 flex-col items-center justify-center rounded-[12px] border border-line bg-elevated transition hover:border-fg/30 sm:w-auto">
              <span className="font-display text-xl font-black uppercase tracking-[.08em] transition group-hover:text-brand">{make}</span>
              <span className="mt-1 text-[11px] text-muted">{models.length} model{models.length > 1 ? "s" : ""}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* BEST SELLERS */}
      <section className="container-x py-6 sm:py-10">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Best sellers</p>
            <h2 className="mt-1 text-2xl font-extrabold sm:text-3xl">{garage ? `Popular for your ${garage.model}` : "What Nairobi drivers are buying"}</h2>
          </div>
          <Link href={garage ? "/parts?fit=1" : "/parts"} className="flex shrink-0 items-center gap-1 text-sm font-semibold hover:text-brand">View all <ArrowRight className="size-4" /></Link>
        </div>
        <ProductGrid products={best} catalog={catalog} garage={garage} priorityCount={2} />
      </section>

      {/* REQUEST BANNER */}
      <section className="container-x py-6 sm:py-10">
        <div className="relative overflow-hidden rounded-[16px] bg-brand p-6 text-white sm:p-10">
          <div aria-hidden className="absolute -right-10 -top-10 size-64 rounded-full border-[28px] border-white/10" />
          <div aria-hidden className="absolute -bottom-20 right-32 size-48 rounded-full border-[20px] border-white/10" />
          <div className="relative grid grid-cols-1 items-center gap-6 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <h2 className="text-2xl font-black sm:text-4xl">Can&apos;t find your part?</h2>
              <p className="mt-2 max-w-xl text-white/85">Send us your chassis number and a photo of the old part. We source from our network of importers and reply with a quote – usually within 2 hours.</p>
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-sm font-medium">
                <li className="flex items-center gap-1.5"><Camera className="size-4" /> Snap the old part</li>
                <li className="flex items-center gap-1.5"><CheckCircle2 className="size-4" /> We confirm fitment</li>
                <li className="flex items-center gap-1.5"><Wrench className="size-4" /> Delivered to your mechanic</li>
              </ul>
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row lg:flex-col">
              <Link href="/request-part" className="btn flex-1 bg-white text-brand hover:bg-white/90">Request a part <ArrowRight className="size-4" /></Link>
              <a href={whatsappLink(SITE.whatsapp, "Hi Clean Spares, I'm looking for a part. Make/model/year: ")} target="_blank" rel="noopener" className="btn flex-1 border border-white/40 text-white hover:bg-white/10"><WhatsAppIcon className="size-5" /> Ask on WhatsApp</a>
            </div>
          </div>
        </div>
      </section>

      {/* NEW ARRIVALS */}
      <section className="container-x py-6 sm:py-10">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div><p className="eyebrow">Just landed</p><h2 className="mt-1 text-2xl font-extrabold sm:text-3xl">New arrivals</h2></div>
          <Link href="/parts?sort=newest" className="flex shrink-0 items-center gap-1 text-sm font-semibold hover:text-brand">View all <ArrowRight className="size-4" /></Link>
        </div>
        <ProductGrid products={fresh} catalog={catalog} garage={garage} />
      </section>

      {/* TRADE */}
      <section className="container-x py-6 sm:py-10">
        <div className="grid grid-cols-1 overflow-hidden rounded-[16px] border border-line bg-surface lg:grid-cols-2">
          <div className="p-6 sm:p-10">
            <p className="eyebrow">For mechanics, garages &amp; fleets</p>
            <h2 className="mt-2 text-2xl font-extrabold sm:text-3xl">Trade pricing and bulk ordering</h2>
            <p className="mt-3 text-muted">Open a free trade account to see trade prices on every part, order in bulk and get priority same-day dispatch to your garage.</p>
            <Link href="/trade" className="btn-dark mt-6">Apply for a trade account <ArrowRight className="size-4" /></Link>
          </div>
          <div className="grid grid-cols-3 gap-px bg-line">
            {[["Up to 18%", "trade discount"], ["Same day", "garage dispatch"], ["Monthly", "statements"]].map(([a, b]) => (
              <div key={b} className="flex flex-col justify-center bg-surface p-4 text-center sm:p-6">
                <p className="font-display text-xl font-black text-brand sm:text-3xl">{a}</p>
                <p className="mt-1 text-xs text-muted sm:text-sm">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
