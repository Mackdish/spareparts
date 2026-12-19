import type { Metadata } from "next";
import { TrackForm } from "@/components/orders/track-form";

export const metadata: Metadata = { title: "Track your order", description: "Enter your Clean Spares order number and phone number to see your order status." };

export default async function TrackPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  return (
    <div className="container-x max-w-3xl py-10 sm:py-16">
      <p className="eyebrow">Order status</p>
      <h1 className="mt-1 text-3xl font-black sm:text-4xl">Track your order</h1>
      <p className="mt-2 text-muted">Enter the order number from your confirmation SMS and the phone number you used at checkout.</p>
      <TrackForm initialOrder={order ?? ""} />
    </div>
  );
}
