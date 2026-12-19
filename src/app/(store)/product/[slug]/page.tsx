import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Clock, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { ProductGrid } from "@/components/catalog/product-grid";
import { FitBadge, GradeBadge, StockBadge } from "@/components/product/badges";
import { BoughtTogether } from "@/components/product/bought-together";
import { ChangeVehicleButton } from "@/components/product/change-vehicle";
import { Gallery } from "@/components/product/gallery";
import { Price } from "@/components/product/price";
import { ProductActions } from "@/components/product/product-actions";
import { Tabs } from "@/components/product/tabs";
import { getCatalog, getCatalogFor, lookups } from "@/lib/catalog";
import { GRADE_LABEL, SITE } from "@/lib/config";
import { formatKES, slugify } from "@/lib/format";
import { fitStatus } from "@/lib/garage";
import { readGarage } from "@/lib/garage-server";
import { effectivePrice } from "@/lib/pricing";
import { getViewer } from "@/lib/viewer";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const catalog = await getCatalog();
  const p = catalog.products.find((x) => x.slug === slug);
  if (!p) return {};
  const brand = lookups(catalog).brand(p.brand_id)?.name ?? "";
  const models = [...new Set(p.fitment.map((id) => lookups(catalog).vehicle(id)).filter(Boolean).map((v) => v!.model))].slice(0, 4).join(", ");
  const title = `${p.name} (${p.part_number})`;
  const description = `${brand} ${p.name}, part no. ${p.part_number}${models ? ` – fits ${models}` : ""}. ${GRADE_LABEL[p.grade]} quality at ${formatKES(p.price)}. Same-day Nairobi delivery, M-Pesa accepted.`;
  return {
    title,
    description,
    alternates: { canonical: `/product/${p.slug}` },
    openGraph: { title, description, type: "website", url: `/product/${p.slug}` },
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const [viewer, garage] = await Promise.all([getViewer(), readGarage()]);
  const catalog = await getCatalogFor(viewer);
  const p = catalog.products.find((x) => x.slug === slug);
  if (!p) notFound();
  const L = lookups(catalog);
  const brand = L.brand(p.brand_id);
  const category = L.category(p.category_id);
  const fit = fitStatus(p, garage);
  const fitment = p.fitment.map((id) => L.vehicle(id)).filter((v): v is NonNullable<typeof v> => !!v).sort((a, b) => `${a.make}${a.model}${a.year_from}`.localeCompare(`${b.make}${b.model}${b.year_from}`));
  const images = p.images.every((i) => i.startsWith("/parts/")) ? [...p.images, `/api/pack/${p.slug}.svg`] : p.images;
  const price = effectivePrice(p);
  const payload = (x: typeof p) => ({ productId: x.id, slug: x.slug, name: x.name, part_number: x.part_number, image: x.images[0] ?? "", price: effectivePrice(x) });
  const fbt = p.frequently_bought.map((id) => catalog.products.find((x) => x.id === id)).filter((x): x is typeof p => !!x);
  const related = catalog.products
    .filter((x) => x.id !== p.id && x.category_id === p.category_id && !p.frequently_bought.includes(x.id))
    .sort((a, b) => (fitStatus(b, garage) === "fits" ? 1 : 0) - (fitStatus(a, garage) === "fits" ? 1 : 0) || b.popularity - a.popularity)
    .slice(0, 4);
  const vehicleText = garage ? `${garage.make} ${garage.model} ${garage.year} (${garage.chassis})` : undefined;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    sku: p.part_number,
    mpn: p.part_number,
    brand: { "@type": "Brand", name: brand?.name },
    category: category?.name,
    description: p.description,
    image: images.map((i) => new URL(i, SITE.url).toString()),
    offers: { "@type": "Offer", priceCurrency: "KES", price: p.price, availability: p.stock_qty > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock", url: `${SITE.url}/product/${p.slug}`, itemCondition: "https://schema.org/NewCondition" },
  };

  return (
    <div className="container-x py-5 pb-28 sm:py-8 lg:pb-8" data-wa-product={`${p.name} (part no. ${p.part_number}) – ${formatKES(price)}${vehicleText ? `, for my ${vehicleText}` : ""}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-xs text-muted">
        <Link href="/" className="hover:text-fg">Home</Link><ChevronRight className="size-3" />
        <Link href="/parts" className="hover:text-fg">Parts</Link><ChevronRight className="size-3" />
        {category && <><Link href={`/parts/${category.slug}`} className="hover:text-fg">{category.name}</Link><ChevronRight className="size-3" /></>}
        <span className="line-clamp-1 text-fg">{p.name}</span>
      </nav>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
        <div className="lg:sticky lg:top-32 lg:self-start"><Gallery images={images} alt={p.name} /></div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <GradeBadge grade={p.grade} />
            <StockBadge qty={p.stock_qty} threshold={p.low_stock_threshold} />
            {p.trade_price == null && p.compare_at_price && p.compare_at_price > p.price && <span className="chip bg-sun text-graphite">Sale</span>}
          </div>
          <p className="mt-4 text-sm font-semibold uppercase tracking-wider text-muted">{brand?.name}</p>
          <h1 className="mt-1 text-2xl font-black leading-tight sm:text-[32px]">{p.name}</h1>
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <div className="flex gap-1.5"><dt className="text-muted">Part no.</dt><dd className="font-mono font-semibold">{p.part_number}</dd></div>
            {p.oem_numbers.length > 0 && <div className="flex gap-1.5"><dt className="text-muted">OEM ref.</dt><dd className="font-mono">{p.oem_numbers.join(", ")}</dd></div>}
          </dl>

          <div className="mt-5"><Price product={p} size="lg" /></div>
          {viewer.isTrade && p.trade_price != null && <p className="mt-1 text-xs text-muted">You save {formatKES(p.price - p.trade_price)} with your trade account.</p>}

          <div className="mt-5 space-y-2">
            {garage ? <FitBadge status={fit} garage={garage} size="lg" /> : null}
            <ChangeVehicleButton hasGarage={!!garage} />
          </div>

          <div className="mt-6"><ProductActions item={payload(p)} stock={p.stock_qty} vehicle={vehicleText} /></div>

          <ul className="mt-6 grid grid-cols-1 gap-3 rounded-[12px] bg-surface p-4 text-sm sm:grid-cols-2">
            <li className="flex gap-2.5"><Truck className="size-5 shrink-0 text-brand" /><span><b>Same-day Nairobi delivery</b><br /><span className="text-muted">Boda Ksh 300 · Upcountry Ksh 600</span></span></li>
            <li className="flex gap-2.5"><ShieldCheck className="size-5 shrink-0 text-brand" /><span><b>{p.warranty_months ? `${p.warranty_months}-month warranty` : "Quality guaranteed"}</b><br /><span className="text-muted">{GRADE_LABEL[p.grade]} part</span></span></li>
            <li className="flex gap-2.5"><RotateCcw className="size-5 shrink-0 text-brand" /><span><b>7-day returns</b><br /><span className="text-muted">Unused, in original packaging</span></span></li>
            <li className="flex gap-2.5"><Clock className="size-5 shrink-0 text-brand" /><span><b>Pickup in 1–2 hours</b><br /><span className="text-muted">{SITE.address}</span></span></li>
          </ul>
        </div>
      </div>

      <section className="mt-10 sm:mt-14">
        <Tabs tabs={[
          {
            id: "specs", label: "Specifications", content: (
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                <table className="w-full overflow-hidden rounded-[12px] text-sm">
                  <tbody className="divide-y divide-line">
                    {[["Brand", brand?.name ?? "–"], ["Part number", p.part_number], ["Grade", GRADE_LABEL[p.grade]], ["Category", category?.name ?? "–"], ...Object.entries(p.specs)].map(([k, v]) => (
                      <tr key={k} className="odd:bg-surface"><th className="w-2/5 px-4 py-3 text-left font-medium text-muted">{k}</th><td className="px-4 py-3 font-semibold">{v}</td></tr>
                    ))}
                  </tbody>
                </table>
                <div className="text-sm leading-relaxed text-muted"><h3 className="mb-2 text-base font-bold text-fg">About this part</h3><p>{p.description}</p></div>
              </div>
            ),
          },
          {
            id: "fitment", label: `Compatible vehicles (${p.universal ? "universal" : fitment.length})`, content: p.universal && fitment.length === 0 ? (
              <p className="text-sm text-muted">This is a universal item that suits most vehicles. Check the specifications or ask us on WhatsApp to confirm.</p>
            ) : (
              <div className="overflow-x-auto rounded-[12px] border border-line">
                <table className="w-full min-w-[560px] text-sm">
                  <thead className="bg-surface text-left text-xs uppercase tracking-wider text-muted">
                    <tr><th className="px-4 py-3">Make</th><th className="px-4 py-3">Model</th><th className="px-4 py-3">Years</th><th className="px-4 py-3">Engine</th><th className="px-4 py-3">Chassis</th></tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {fitment.map((v) => {
                      const mine = garage?.vehicleId === v.id;
                      return (
                        <tr key={v.id} className={mine ? "bg-emerald-50 font-semibold dark:bg-emerald-500/10" : ""}>
                          <td className="px-4 py-3">{v.make}</td>
                          <td className="px-4 py-3"><Link className="hover:text-brand" href={`/parts/${slugify(v.make)}/${slugify(v.model)}`}>{v.model}</Link>{mine && <span className="ml-2 text-xs text-emerald-600">✓ Your vehicle</span>}</td>
                          <td className="px-4 py-3">{v.year_from}–{v.year_to}</td>
                          <td className="px-4 py-3">{v.engine}</td>
                          <td className="px-4 py-3 font-mono">{v.chassis_code}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ),
          },
          {
            id: "warranty", label: "Warranty & Returns", content: (
              <div className="prose-cs max-w-2xl">
                <p><b className="text-fg">Warranty:</b> {p.warranty_months ? `${p.warranty_months} months against manufacturing defects when fitted by a qualified mechanic.` : "Covered by our genuine-parts guarantee. Consumables (oils, fluids, bulbs) are not covered once opened or fitted."}</p>
                <ul className="mt-3">
                  <li>Returns accepted within 7 days if the part is unused, undamaged and in its original packaging.</li>
                  <li>Wrong part supplied by us? We collect and exchange it free within Nairobi.</li>
                  <li>Electrical parts are returnable only if faulty on arrival.</li>
                </ul>
                <p className="mt-3"><Link href="/returns" className="font-semibold text-brand">Read the full Returns & Warranty policy →</Link></p>
              </div>
            ),
          },
        ]} />
      </section>

      {fbt.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-4 text-xl font-extrabold sm:text-2xl">Frequently bought together</h2>
          <BoughtTogether items={[p, ...fbt].map((x) => ({ ...payload(x), inStock: x.stock_qty > 0 }))} />
        </section>
      )}

      {related.length > 0 && (
        <section className="mt-12">
          <div className="mb-4 flex items-end justify-between"><h2 className="text-xl font-extrabold sm:text-2xl">Related parts</h2>{category && <Link href={`/parts/${category.slug}`} className="text-sm font-semibold hover:text-brand">More {category.name} →</Link>}</div>
          <ProductGrid products={related} catalog={catalog} garage={garage} />
        </section>
      )}
    </div>
  );
}
