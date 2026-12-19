import type { Metadata } from "next";
import { Clock, PackageSearch, ShieldCheck } from "lucide-react";
import { PartRequestForm } from "@/components/forms/part-request-form";
import { WhatsAppIcon } from "@/components/layout/whatsapp-float";
import { getCatalog } from "@/lib/catalog";
import { SITE } from "@/lib/config";
import { whatsappLink } from "@/lib/format";
import { readGarage } from "@/lib/garage-server";

export const metadata: Metadata = { title: "Request a Part", description: "Can't find your spare part? Send your vehicle details, chassis number and a photo – Clean Spares will source it and send a quote." };

export default async function RequestPartPage() {
  const [catalog, garage] = await Promise.all([getCatalog(), readGarage()]);
  return (
    <div className="container-x py-10 sm:py-14">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <p className="eyebrow">Part request</p>
          <h1 className="mt-1 text-3xl font-black sm:text-5xl">Can&apos;t find your part?</h1>
          <p className="mt-3 text-muted sm:text-lg">Our online shop shows our fast-moving stock. We source thousands more parts every week through trusted importers in Japan, Dubai and Singapore.</p>
          <ul className="mt-8 space-y-5">
            {[[PackageSearch, "Tell us what you need", "Vehicle, chassis number and a photo of the old part are ideal."], [Clock, "Quote in about 2 hours", "We confirm the exact part and price by phone or WhatsApp."], [ShieldCheck, "Fitment guaranteed", "Matched to your chassis number before it leaves our shop."]].map(([Icon, t, d]) => {
              const I = Icon as typeof Clock;
              return <li key={t as string} className="flex gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand/10 text-brand"><I className="size-5" /></span><span><b className="block">{t as string}</b><span className="text-sm text-muted">{d as string}</span></span></li>;
            })}
          </ul>
          <a href={whatsappLink(SITE.whatsapp, "Hi Clean Spares, I'm looking for a part.")} target="_blank" rel="noopener" className="btn-whatsapp mt-8"><WhatsAppIcon className="size-5" /> Prefer WhatsApp? Chat now</a>
        </div>
        <PartRequestForm vehicles={catalog.vehicles} defaults={{ make: garage?.make, model: garage?.model, year: garage?.year, chassis: garage?.chassis }} />
      </div>
    </div>
  );
}
