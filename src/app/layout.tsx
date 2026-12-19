import type { Metadata, Viewport } from "next";
import "@fontsource-variable/archivo/wght.css";
import "@fontsource-variable/inter/wght.css";
import "./globals.css";
import { CartProvider } from "@/components/cart/cart-context";
import { GarageProvider } from "@/components/garage/garage-context";
import { GarageModal } from "@/components/garage/garage-modal";
import { themeScript } from "@/components/layout/theme-toggle";
import { getCatalog } from "@/lib/catalog";
import { SITE } from "@/lib/config";
import { readGarage } from "@/lib/garage-server";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: "Clean Spares – Genuine Car Spare Parts in Nairobi, Kenya", template: "%s | Clean Spares" },
  description: "Genuine (OEM) and quality aftermarket spare parts for Toyota, Nissan, Mazda, Subaru, Honda, Mitsubishi and Isuzu. Shop by vehicle, pay with M-Pesa, same-day Nairobi delivery.",
  applicationName: "Clean Spares",
  openGraph: { type: "website", siteName: "Clean Spares", locale: "en_KE" },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#0f0f10" }],
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [catalog, garage] = await Promise.all([getCatalog(), readGarage()]);
  return (
    <html lang="en-KE" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <CartProvider>
          <GarageProvider vehicles={catalog.vehicles} initial={garage}>
            {children}
            <GarageModal />
          </GarageProvider>
        </CartProvider>
      </body>
    </html>
  );
}
