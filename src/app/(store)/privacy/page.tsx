import type { Metadata } from "next";
import { InfoPage } from "@/components/layout/info-page";
import { SITE } from "@/lib/config";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <InfoPage eyebrow="Policies" title="Privacy Policy" updated="December 2026" intro="How Clean Spares collects and uses your information, in line with Kenya's Data Protection Act, 2019.">
      <h2>What we collect</h2>
      <ul>
        <li>Contact details you give us: name, phone number, email and delivery address.</li>
        <li>Vehicle details: make, model, year, engine and chassis number, and photos you upload with part requests.</li>
        <li>Order and payment records, including M-Pesa transaction references. We never see or store your M-Pesa PIN.</li>
        <li>Basic technical data such as device type and pages visited, to keep the site fast and secure.</li>
      </ul>
      <h2>How we use it</h2>
      <ul>
        <li>To process and deliver your orders and send order updates by SMS, WhatsApp or email.</li>
        <li>To check parts against your vehicle and answer part requests.</li>
        <li>To manage customer and trade accounts.</li>
        <li>To send offers – only if you opt in. You can opt out any time.</li>
      </ul>
      <h2>Sharing</h2>
      <p>We share only what&apos;s needed with delivery riders and courier companies, Safaricom (M-Pesa) for payments, and our hosting providers. We don&apos;t sell your data.</p>
      <h2>Your rights</h2>
      <p>You can ask to see, correct or delete your personal data, or object to its use, by emailing {SITE.email}. We keep order records for as long as required by Kenyan tax law.</p>
      <h2>Cookies</h2>
      <p>We use essential cookies to remember your cart, selected vehicle and sign-in. We don&apos;t use advertising cookies.</p>
    </InfoPage>
  );
}
