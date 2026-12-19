import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { CheckCircle2, Smartphone } from "lucide-react";
import { OrderTimeline } from "@/components/orders/timeline";
import { DELIVERY, SITE } from "@/lib/config";
import { formatKES } from "@/lib/format";
import { trackOrder } from "@/lib/orders";

export const metadata: Metadata = { title: "Order confirmed", robots: { index: false } };

export default async function OrderConfirmation({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<{ stk?: string }> }) {
  const [{ number }, { stk }] = await Promise.all([params, searchParams]);
  const [cNum, cPhone] = ((await cookies()).get("cs_last_order")?.value ?? "").split("|");
  const order = cNum === number && cPhone ? await trackOrder(number, cPhone) : null;

  return (
    <div className="container-x max-w-3xl py-10 sm:py-16">
      <div className="text-center">
        <span className="mx-auto grid size-16 animate-fade-up place-items-center rounded-full bg-emerald-500 text-white"><CheckCircle2 className="size-9" /></span>
        <h1 className="mt-5 text-3xl font-black sm:text-4xl">Thank you{order ? `, ${order.customer_name}` : ""}!</h1>
        <p className="mt-2 text-muted">Your order has been placed.</p>
        <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-sm">Order number <b className="font-mono text-base tracking-wide">{number}</b></p>
      </div>

      {order?.status === "awaiting_payment" && (
        <div className="mt-8 rounded-[16px] border-2 border-[#4CAF50] bg-[#4CAF50]/5 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <Smartphone className="mt-0.5 size-6 shrink-0 text-[#2e7d32]" />
            {stk === "sent" ? (
              <div><h2 className="text-lg font-extrabold">Check your phone</h2><p className="mt-1 text-sm text-muted">We&apos;ve sent an M-Pesa prompt for <b className="text-fg">{formatKES(order.total)}</b>. Enter your PIN to complete payment.</p></div>
            ) : (
              <div>
                <h2 className="text-lg font-extrabold">Complete payment via M-Pesa</h2>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted">
                  <li>Go to <b className="text-fg">M-Pesa → Lipa na M-Pesa → Buy Goods and Services</b></li>
                  <li>Till number: <b className="font-mono text-fg">{SITE.till}</b></li>
                  <li>Amount: <b className="text-fg">{formatKES(order.total)}</b></li>
                  <li>We&apos;ll confirm by SMS once received. Quote order <b className="text-fg">{number}</b> on WhatsApp if needed.</li>
                </ol>
              </div>
            )}
          </div>
        </div>
      )}

      {order && (
        <div className="mt-8 space-y-6">
          <div className="card p-5 sm:p-6"><OrderTimeline status={order.status} history={order.history} /></div>
          <div className="card p-5 sm:p-6">
            <h2 className="font-extrabold">Summary</h2>
            <ul className="mt-3 divide-y divide-line text-sm">
              {order.items.map((i, n) => <li key={n} className="flex justify-between py-2"><span>{i.quantity} × {i.name}</span></li>)}
            </ul>
            <dl className="mt-3 grid gap-1 border-t border-line pt-3 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{DELIVERY[order.delivery_method].label}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Payment</dt><dd>{order.payment_method === "mpesa" ? "M-Pesa" : "Pay on delivery"}</dd></div>
              <div className="flex justify-between text-base"><dt className="font-bold">Total</dt><dd className="font-display font-black">{formatKES(order.total)}</dd></div>
            </dl>
          </div>
        </div>
      )}

      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <Link href={`/track?order=${number}`} className="btn-dark">Track order</Link>
        <Link href="/parts" className="btn-outline">Continue shopping</Link>
      </div>
    </div>
  );
}
