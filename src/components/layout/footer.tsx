import Link from "next/link";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { SITE } from "@/lib/config";
import { Logo } from "./logo";

const cols = [
  { title: "Shop", links: [["Filters & Oils", "/parts/filters-oils"], ["Brakes", "/parts/brakes"], ["Suspension & Steering", "/parts/suspension-steering"], ["Engine Parts", "/parts/engine-parts"], ["Electrical & Batteries", "/parts/electrical-batteries"], ["Cooling", "/parts/cooling"], ["Tyres & Wheels", "/parts/tyres-wheels"]] },
  { title: "Help", links: [["Track your order", "/track"], ["Request a part", "/request-part"], ["Trade accounts", "/trade"], ["FAQs", "/faqs"], ["Contact us", "/contact"], ["About us", "/about"]] },
  { title: "Policies", links: [["Returns & Warranty", "/returns"], ["Privacy policy", "/privacy"], ["Terms & conditions", "/terms"]] },
];

export function Footer() {
  return (
    <footer className="no-print mt-20 bg-graphite text-white/80">
      <div className="container-x grid grid-cols-1 gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <div className="text-white"><Logo /></div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed">Genuine and quality aftermarket parts for Toyota, Nissan, Mazda, Subaru, Honda, Mitsubishi and Isuzu – checked against your vehicle before they leave our shop.</p>
          <ul className="mt-5 space-y-2.5 text-sm">
            <li className="flex gap-2"><MapPin className="size-4 shrink-0 text-sun" />{SITE.address}</li>
            <li className="flex gap-2"><Phone className="size-4 shrink-0 text-sun" /><a href={`tel:${SITE.phone.replace(/\s/g, "")}`} className="hover:text-white">{SITE.phone}</a></li>
            <li className="flex gap-2"><Mail className="size-4 shrink-0 text-sun" /><a href={`mailto:${SITE.email}`} className="hover:text-white">{SITE.email}</a></li>
            <li className="flex gap-2"><Clock className="size-4 shrink-0 text-sun" />{SITE.hours}</li>
          </ul>
        </div>
        {cols.map((c) => (
          <div key={c.title}>
            <p className="font-display text-sm font-bold uppercase tracking-wider text-white">{c.title}</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {c.links.map(([l, h]) => <li key={h}><Link href={h} className="hover:text-white">{l}</Link></li>)}
            </ul>
            {c.title === "Policies" && (
              <div className="mt-6 rounded-[12px] border border-white/10 bg-white/5 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/60">Pay with M-Pesa</p>
                <p className="mt-1 text-sm">Buy Goods Till</p>
                <p className="font-display text-xl font-extrabold tracking-wide text-sun">{SITE.till}</p>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col items-center justify-between gap-3 py-5 text-xs sm:flex-row">
          <p>© {new Date().getFullYear()} Clean Spares, Nairobi. All rights reserved.</p>
          <div className="flex gap-4">
            {Object.entries(SITE.socials).map(([k, v]) => <a key={k} href={v} target="_blank" rel="noopener" className="capitalize hover:text-white">{k === "x" ? "X" : k}</a>)}
          </div>
        </div>
      </div>
    </footer>
  );
}
