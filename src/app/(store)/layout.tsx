import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { WhatsAppFloat } from "@/components/layout/whatsapp-float";
import { DEMO_MODE } from "@/lib/env";
import { getViewer } from "@/lib/viewer";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  return (
    <>
      {DEMO_MODE && (
        <div className="no-print bg-sun px-4 py-1.5 text-center text-xs font-semibold text-graphite">
          Demo mode – sample catalogue, orders are not real. Connect Supabase to go live.
        </div>
      )}
      <Header signedIn={!!viewer.userId} isAdmin={viewer.isAdmin} isTrade={viewer.isTrade} />
      <main id="main" className="min-h-[60vh]">{children}</main>
      <Footer />
      <WhatsAppFloat />
    </>
  );
}
