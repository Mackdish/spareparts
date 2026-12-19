import type { Metadata } from "next";
import { InfoPage } from "@/components/layout/info-page";

export const metadata: Metadata = { title: "Terms & Conditions" };

export default function TermsPage() {
  return (
    <InfoPage eyebrow="Policies" title="Terms & Conditions" updated="December 2026">
      <h2>1. About these terms</h2>
      <p>These terms apply to purchases from Clean Spares through this website, WhatsApp or our shop. By placing an order you accept them.</p>
      <h2>2. Prices and payment</h2>
      <ul>
        <li>All prices are in Kenya Shillings (KES) and include VAT where applicable.</li>
        <li>M-Pesa orders are confirmed once payment is received. Unpaid orders may be cancelled after 24 hours.</li>
        <li>Pay on delivery is available within Nairobi only. Please have the exact amount ready.</li>
        <li>Trade prices are available only to approved trade accounts and may be withdrawn for misuse.</li>
      </ul>
      <h2>3. Fitment</h2>
      <p>We match parts using the vehicle details you provide. Fitment shown on the website is a guide; giving us your chassis number lets us confirm it. We are not responsible for incorrect parts resulting from incorrect vehicle details.</p>
      <h2>4. Delivery</h2>
      <p>Delivery times are estimates. Same-day Nairobi delivery applies to orders confirmed by 3pm, Monday to Saturday. Risk passes to you on delivery or collection.</p>
      <h2>5. Returns and warranty</h2>
      <p>See our Returns &amp; Warranty policy. Nothing in these terms limits your rights under the Consumer Protection Act, 2012.</p>
      <h2>6. Liability</h2>
      <p>Parts should be fitted by a qualified mechanic. Our liability is limited to the price of the part, except where the law says otherwise.</p>
      <h2>7. Governing law</h2>
      <p>These terms are governed by the laws of Kenya.</p>
    </InfoPage>
  );
}
