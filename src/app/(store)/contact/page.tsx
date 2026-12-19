import type { Metadata } from "next";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { WhatsAppIcon } from "@/components/layout/whatsapp-float";
import { SITE } from "@/lib/config";
import { whatsappLink } from "@/lib/format";

export const metadata: Metadata = { title: "Contact Us", description: `Visit Clean Spares at ${SITE.address}, call ${SITE.phone} or chat on WhatsApp. Open ${SITE.hours}.` };

export default function ContactPage() {
  const items = [
    { icon: Phone, label: "Call us", value: SITE.phone, href: `tel:${SITE.phone.replace(/\s/g, "")}` },
    { icon: Mail, label: "Email", value: SITE.email, href: `mailto:${SITE.email}` },
    { icon: MapPin, label: "Visit the shop", value: SITE.address },
    { icon: Clock, label: "Opening hours", value: "Mon–Sat: 8am – 6pm · Sun & public holidays: closed" },
  ];
  return (
    <div className="container-x py-10 sm:py-16">
      <p className="eyebrow">Contact</p>
      <h1 className="mt-1 text-3xl font-black sm:text-5xl">We&apos;re here to help</h1>
      <p className="mt-3 max-w-xl text-muted">Not sure which part you need? Send us your chassis number on WhatsApp and we&apos;ll confirm the right one.</p>
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-3">
          <a href={whatsappLink(SITE.whatsapp, "Hi Clean Spares, I need help with a part.")} target="_blank" rel="noopener" className="btn-whatsapp w-full"><WhatsAppIcon className="size-5" /> Chat on WhatsApp</a>
          {items.map(({ icon: Icon, label, value, href }) => (
            <div key={label} className="card flex items-start gap-4 p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand/10 text-brand"><Icon className="size-5" /></span>
              <div><p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>{href ? <a href={href} className="font-semibold hover:text-brand">{value}</a> : <p className="font-semibold">{value}</p>}</div>
            </div>
          ))}
        </div>
        <div className="overflow-hidden rounded-[16px] border border-line bg-surface">
          <iframe title="Clean Spares location map" src={`https://www.google.com/maps?q=${encodeURIComponent(SITE.mapQuery)}&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="h-[360px] w-full lg:h-full lg:min-h-[460px]" />
        </div>
      </div>
    </div>
  );
}
