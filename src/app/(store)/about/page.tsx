import type { Metadata } from "next";
import Link from "next/link";
import { TrustStrip } from "@/components/home/trust-strip";
import { InfoPage } from "@/components/layout/info-page";

export const metadata: Metadata = { title: "About Us", description: "Clean Spares is a Nairobi spare parts specialist supplying genuine and quality aftermarket parts for Japanese and commercial vehicles." };

export default function AboutPage() {
  return (
    <>
      <InfoPage eyebrow="About us" title="Clean parts. Honest advice." intro="Clean Spares started with a simple idea: buying a spare part in Nairobi shouldn't feel like a gamble.">
        <p>Too many drivers and mechanics have bought a part that looked right, only to find it didn&apos;t fit – or didn&apos;t last. We built Clean Spares to fix that. Every part we sell is matched to the vehicle by chassis code and engine, and clearly labelled as <b className="text-fg">Genuine</b>, <b className="text-fg">OEM-equivalent</b> or <b className="text-fg">Budget</b> so you always know what you&apos;re paying for.</p>
        <h2>What we stock</h2>
        <p>Service parts, brakes, suspension, engine, cooling, electrical and body parts for the cars Kenyans actually drive – Toyota Probox, Fielder, Vitz and Premio, Nissan Note and X-Trail, Mazda Demio, Subaru Forester, Honda Fit and more – plus a growing range for Isuzu D-Max, NQR and other commercial vehicles.</p>
        <h2>Who we serve</h2>
        <ul>
          <li><b className="text-fg">Car owners</b> who want the right part delivered the same day.</li>
          <li><b className="text-fg">Mechanics and garages</b> who need reliable stock and <Link href="/trade" className="text-brand">trade pricing</Link>.</li>
          <li><b className="text-fg">Fleet owners</b> who need parts fast to keep vehicles earning.</li>
        </ul>
        <h2>Our promise</h2>
        <p>If we sell a part as genuine, it&apos;s genuine – or your money back. If we supply the wrong part, we exchange it at our cost.</p>
      </InfoPage>
      <div className="container-x max-w-5xl"><TrustStrip /></div>
    </>
  );
}
