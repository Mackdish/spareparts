import type { Metadata } from "next";
import { InfoPage } from "@/components/layout/info-page";
import { SITE } from "@/lib/config";

export const metadata: Metadata = { title: "Returns & Warranty Policy", description: "Clean Spares returns and warranty policy: 7-day returns on unused parts, free exchange for wrong parts supplied, and manufacturer warranties." };

export default function ReturnsPage() {
  return (
    <InfoPage eyebrow="Policies" title="Returns & Warranty" updated="December 2026">
      <h2>7-day returns</h2>
      <ul>
        <li>You can return a part within 7 days of delivery or collection if it is unused, not fitted, undamaged and in its original packaging with all labels.</li>
        <li>Bring it to our shop or contact us to arrange a pickup. Refunds go back to your M-Pesa number within 2 working days of inspection.</li>
        <li>Return delivery costs are covered by the customer unless the part was faulty or we supplied the wrong item.</li>
      </ul>
      <h2>Wrong part supplied?</h2>
      <p>If we sent a part that doesn&apos;t match the vehicle details or chassis number you gave us, we&apos;ll collect it and exchange it free within Nairobi, or refund the courier cost upcountry.</p>
      <h2>Items we can&apos;t take back</h2>
      <ul>
        <li>Electrical parts (sensors, bulbs, ECUs, alternators) once fitted – unless faulty on arrival.</li>
        <li>Opened oils, fluids and chemicals.</li>
        <li>Special-order parts sourced through a part request, unless faulty.</li>
      </ul>
      <h2>Warranty</h2>
      <p>The warranty period is shown on each product page. Warranties cover manufacturing defects when the part is fitted by a qualified mechanic and used normally. They don&apos;t cover wear and tear, incorrect fitting, accident damage or use in motorsport.</p>
      <p>To claim, contact us with your order number, the mechanic&apos;s report and photos. We&apos;ll replace or refund the part once the claim is confirmed.</p>
      <h2>Genuine parts guarantee</h2>
      <p>Any part sold as “Genuine” is authentic. If it isn&apos;t, we refund you in full plus any fitting costs.</p>
      <p>Questions? Call {SITE.phone} or email {SITE.email}.</p>
    </InfoPage>
  );
}
