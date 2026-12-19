import type { Metadata } from "next";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { DEMO_MODE } from "@/lib/env";
import { supabaseServer } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  const viewer = await getViewer();
  let addresses: { id: string; label: string; county: string; town: string; landmark: string | null }[] = [];
  if (!DEMO_MODE && viewer.userId) {
    const sb = await supabaseServer();
    const { data } = await sb.from("addresses").select("id,label,county,town,landmark").order("is_default", { ascending: false });
    addresses = data ?? [];
  }
  return (
    <CheckoutForm
      defaults={{ name: viewer.profile?.full_name ?? "", phone: viewer.profile?.phone ?? "", email: viewer.profile?.email ?? "" }}
      addresses={addresses}
      signedIn={!!viewer.userId}
    />
  );
}
