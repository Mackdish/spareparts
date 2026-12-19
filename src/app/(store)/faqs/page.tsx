import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/config";

export const metadata: Metadata = { title: "FAQs", description: "Answers about part fitment, genuine vs OEM parts, delivery times and fees, M-Pesa payment, returns and trade accounts at Clean Spares." };

const faqs: [string, React.ReactNode][] = [
  ["How do I know a part fits my car?", <>Add your vehicle in <b>My Garage</b> (make, model, year and engine). Every product then shows “Fits your …” or a “may not fit” warning. For 100% certainty, add your chassis number at checkout or send it on WhatsApp – we check every order before dispatch.</>],
  ["What's the difference between Genuine, OEM-equivalent and Budget?", <><b>Genuine</b> parts are made for and branded by the vehicle manufacturer (e.g. Toyota). <b>OEM-equivalent</b> parts come from companies that supply car makers (Denso, Aisin, KYB, Advics) – same quality, better price. <b>Budget</b> parts are quality-checked aftermarket options for everyday use.</>],
  ["Where is my chassis number?", <>It&apos;s on your logbook (“Chassis/Frame”) and on a plate in the engine bay. The first part – e.g. NZE141, NCP51, E11 – identifies your model generation. You can search it directly in our search bar.</>],
  ["How much is delivery and how long does it take?", <>Pickup at our shop is free (ready in 1–2 hours). Boda delivery within Nairobi is Ksh 300, same day for orders confirmed by 3pm. Nairobi outskirts Ksh 500. Upcountry courier Ksh 600, 1–2 days.</>],
  ["How do I pay?", <>Pay with M-Pesa – we send a prompt to your phone at checkout – or to our Buy Goods Till <b>{SITE.till}</b>. Nairobi customers can also pay on delivery.</>],
  ["Can I return a part?", <>Yes, within 7 days if it&apos;s unused and in its original packaging. See our <Link href="/returns" className="text-brand">Returns &amp; Warranty policy</Link>.</>],
  ["Do you offer trade prices for mechanics?", <>Yes. <Link href="/trade" className="text-brand">Apply for a trade account</Link> – once approved you&apos;ll see trade prices everywhere on the site.</>],
  ["I can't find my part online. Can you get it?", <>Very likely. Use our <Link href="/request-part" className="text-brand">part request form</Link> with a photo of the old part and we&apos;ll quote you, usually within 2 hours.</>],
];

export default function FaqsPage() {
  return (
    <div className="container-x max-w-3xl py-10 sm:py-16">
      <p className="eyebrow">Help</p>
      <h1 className="mt-1 text-3xl font-black sm:text-5xl">Frequently asked questions</h1>
      <div className="mt-8 divide-y divide-line rounded-[12px] border border-line">
        {faqs.map(([q, a], i) => (
          <details key={i} className="group p-5 [&_summary::-webkit-details-marker]:hidden" open={i === 0}>
            <summary className="flex cursor-pointer items-center justify-between gap-4 font-bold">{q}<span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface text-lg transition group-open:rotate-45">+</span></summary>
            <p className="mt-3 leading-relaxed text-muted">{a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
