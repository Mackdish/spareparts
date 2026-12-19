"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Banknote, Check, ChevronLeft, Loader2, Lock, MapPin, Smartphone, Store, Truck, Zap } from "lucide-react";
import { checkoutAction } from "@/app/actions/checkout";
import { useCart } from "@/components/cart/cart-context";
import { COUNTIES, DELIVERY, NAIROBI_COUNTIES, SITE } from "@/lib/config";
import { formatKES, normalizeKenyanPhone } from "@/lib/format";
import type { DeliveryMethod, PaymentMethod } from "@/lib/types";
import { PROMO_KEY, useQuote } from "./use-quote";

const ICONS: Record<DeliveryMethod, typeof Store> = { pickup: Store, boda: Zap, outskirts: MapPin, courier: Truck };

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="card p-4 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2.5 text-lg font-extrabold"><span className="grid size-7 place-items-center rounded-full bg-graphite text-sm text-white dark:bg-white dark:text-graphite">{n}</span>{title}</h2>
      {children}
    </section>
  );
}

export function CheckoutForm({ defaults, addresses, signedIn }: { defaults: { name: string; phone: string; email: string }; addresses: { id: string; label: string; county: string; town: string; landmark: string | null }[]; signedIn: boolean }) {
  const router = useRouter();
  const { items, ready, clear } = useCart();
  const [promo, setPromo] = useState("");
  const [f, setF] = useState({ ...defaults, county: addresses[0]?.county ?? "Nairobi", town: addresses[0]?.town ?? "", landmark: addresses[0]?.landmark ?? "", notes: "" });
  const [delivery, setDelivery] = useState<DeliveryMethod>("boda");
  const [payment, setPayment] = useState<PaymentMethod>("mpesa");
  const [error, setError] = useState<{ msg: string; field?: string } | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => setPromo(localStorage.getItem(PROMO_KEY) || ""), []);
  const { quote } = useQuote(promo, delivery);

  // Keep delivery/payment consistent with the county
  const nairobiArea = NAIROBI_COUNTIES.includes(f.county);
  useEffect(() => {
    if (!nairobiArea && (delivery === "boda" || delivery === "outskirts")) setDelivery("courier");
    if (nairobiArea && delivery === "courier") setDelivery(f.county === "Nairobi" ? "boda" : "outskirts");
  }, [f.county]); // eslint-disable-line react-hooks/exhaustive-deps
  const codAllowed = DELIVERY[delivery].nairobi;
  useEffect(() => { if (!codAllowed && payment === "cod") setPayment("mpesa"); }, [codAllowed, payment]);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const phoneOk = !f.phone || !!normalizeKenyanPhone(f.phone);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await checkoutAction({
        name: f.name, phone: f.phone, email: f.email, delivery, county: delivery === "pickup" ? undefined : f.county, town: f.town, landmark: f.landmark,
        payment, promo, notes: f.notes, items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      });
      if (!res.ok) { setError({ msg: res.error, field: res.field }); document.getElementById(res.field ?? "checkout-error")?.focus(); return; }
      try {
        const mine = JSON.parse(localStorage.getItem("cs_my_orders") || "[]");
        localStorage.setItem("cs_my_orders", JSON.stringify([res.orderNumber, ...mine].slice(0, 20)));
      } catch {}
      localStorage.removeItem(PROMO_KEY);
      clear();
      router.push(`/order/${res.orderNumber}?stk=${res.stk}`);
    });
  };

  if (ready && !items.length && !pending)
    return (
      <div className="container-x py-20 text-center">
        <h1 className="text-2xl font-black">Your cart is empty</h1>
        <Link href="/parts" className="btn-primary mt-6">Shop parts</Link>
      </div>
    );

  const err = (field: string) => (error?.field === field ? <p className="mt-1 text-xs font-semibold text-brand">{error.msg}</p> : null);

  return (
    <div className="container-x py-6 sm:py-10">
      <Link href="/cart" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-fg"><ChevronLeft className="size-4" /> Back to cart</Link>
      <h1 className="text-2xl font-black sm:text-4xl">Checkout</h1>
      {!signedIn && <p className="mt-1 text-sm text-muted">Checking out as a guest. <Link href="/account/login?next=/checkout" className="font-semibold text-brand">Sign in</Link> to save your details.</p>}

      <form onSubmit={submit} className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px] lg:gap-10" noValidate>
        <div className="space-y-5">
          <Section n={1} title="Your details">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="name">Full name</label>
                <input id="name" className="field" value={f.name} onChange={set("name")} autoComplete="name" required />
                {err("name")}
              </div>
              <div>
                <label className="label" htmlFor="phone">Phone (M-Pesa number)</label>
                <input id="phone" className={`field ${!phoneOk ? "border-brand" : ""}`} value={f.phone} onChange={set("phone")} inputMode="tel" autoComplete="tel" placeholder="07XX XXX XXX" required />
                {!phoneOk ? <p className="mt-1 text-xs text-brand">Use 07XX, 01XX or +254 format</p> : err("phone")}
              </div>
              <div>
                <label className="label" htmlFor="email">Email <span className="font-normal text-muted">(optional)</span></label>
                <input id="email" type="email" className="field" value={f.email} onChange={set("email")} autoComplete="email" />
                {err("email")}
              </div>
            </div>
          </Section>

          <Section n={2} title="Delivery">
            {addresses.length > 0 && (
              <div className="mb-4 flex flex-wrap gap-2">
                {addresses.map((a) => (
                  <button key={a.id} type="button" onClick={() => setF({ ...f, county: a.county, town: a.town, landmark: a.landmark ?? "" })} className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold hover:border-brand">{a.label}: {a.town}</button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="county">County</label>
                <select id="county" className="field" value={f.county} onChange={set("county")}>{COUNTIES.map((c) => <option key={c}>{c}</option>)}</select>
                {err("county")}
              </div>
              <div>
                <label className="label" htmlFor="town">Town / estate</label>
                <input id="town" className="field" value={f.town} onChange={set("town")} placeholder="e.g. Kilimani, Thika Town" autoComplete="address-level2" />
                {err("town")}
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="landmark">Landmark / directions</label>
                <input id="landmark" className="field" value={f.landmark} onChange={set("landmark")} placeholder="e.g. Opposite Shell, Ngong Road – blue gate" />
              </div>
            </div>
            <fieldset className="mt-5">
              <legend className="label">Delivery method</legend>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {(Object.keys(DELIVERY) as DeliveryMethod[]).map((k) => {
                  const d = DELIVERY[k];
                  const Icon = ICONS[k];
                  const disabled = (k === "boda" || k === "outskirts") && !nairobiArea;
                  return (
                    <label key={k} className={`relative flex cursor-pointer items-start gap-3 rounded-[12px] border p-3.5 transition ${delivery === k ? "border-brand bg-brand-50 ring-1 ring-brand dark:bg-brand/10" : "border-line hover:border-fg/30"} ${disabled ? "pointer-events-none opacity-40" : ""}`}>
                      <input type="radio" name="delivery" value={k} checked={delivery === k} onChange={() => setDelivery(k)} className="sr-only" disabled={disabled} />
                      <Icon className={`mt-0.5 size-5 shrink-0 ${delivery === k ? "text-brand" : "text-muted"}`} />
                      <span className="flex-1">
                        <span className="block text-sm font-bold">{d.label}</span>
                        <span className="block text-xs text-muted">{k === "pickup" ? SITE.address : d.eta}</span>
                      </span>
                      <span className="text-sm font-bold">{d.fee ? formatKES(d.fee) : "Free"}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </Section>

          <Section n={3} title="Payment">
            <div className="grid gap-2.5">
              <label className={`flex cursor-pointer items-start gap-3 rounded-[12px] border p-4 transition ${payment === "mpesa" ? "border-brand bg-brand-50 ring-1 ring-brand dark:bg-brand/10" : "border-line hover:border-fg/30"}`}>
                <input type="radio" name="payment" checked={payment === "mpesa"} onChange={() => setPayment("mpesa")} className="sr-only" />
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#4CAF50] text-white"><Smartphone className="size-5" /></span>
                <span className="flex-1">
                  <span className="block font-bold">M-Pesa</span>
                  <span className="block text-xs text-muted">We&apos;ll send a payment prompt (STK push) to {normalizeKenyanPhone(f.phone) ?? "your phone"}. Enter your M-Pesa PIN to pay.</span>
                </span>
                {payment === "mpesa" && <Check className="size-5 text-brand" />}
              </label>
              <label className={`flex items-start gap-3 rounded-[12px] border p-4 transition ${!codAllowed ? "cursor-not-allowed opacity-45" : "cursor-pointer"} ${payment === "cod" ? "border-brand bg-brand-50 ring-1 ring-brand dark:bg-brand/10" : "border-line hover:border-fg/30"}`}>
                <input type="radio" name="payment" disabled={!codAllowed} checked={payment === "cod"} onChange={() => setPayment("cod")} className="sr-only" />
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-graphite text-white dark:bg-white dark:text-graphite"><Banknote className="size-5" /></span>
                <span className="flex-1">
                  <span className="block font-bold">Pay on delivery</span>
                  <span className="block text-xs text-muted">{codAllowed ? "Pay by M-Pesa or cash when your parts arrive. Nairobi orders only." : "Available for Nairobi pickup and delivery only."}</span>
                </span>
                {payment === "cod" && <Check className="size-5 text-brand" />}
              </label>
            </div>
            {err("payment")}
            <label className="mt-4 block">
              <span className="label">Order notes <span className="font-normal text-muted">(optional)</span></span>
              <textarea rows={2} className="field" value={f.notes} onChange={set("notes")} placeholder="Chassis number, preferred delivery time, mechanic's contact…" />
            </label>
          </Section>
        </div>

        <aside className="lg:sticky lg:top-32 lg:self-start">
          <div className="card p-5">
            <h2 className="text-lg font-extrabold">Your order</h2>
            <ul className="mt-4 max-h-72 space-y-3 overflow-y-auto">
              {(quote?.lines ?? []).map((l) => (
                <li key={l.productId} className="flex items-center gap-3 text-sm">
                  <span className="relative grid size-12 shrink-0 place-items-center rounded-lg bg-well"><img src={l.image} alt="" className="size-10" /><span className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-graphite text-[10px] font-bold text-white">{l.quantity}</span></span>
                  <span className="line-clamp-2 flex-1">{l.name}</span>
                  <span className="font-semibold">{formatKES(l.line_total)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="font-semibold">{quote ? formatKES(quote.subtotal) : "…"}</dd></div>
              {quote && quote.discount > 0 && <div className="flex justify-between text-emerald-600"><dt>Discount ({quote.promo?.code})</dt><dd className="font-semibold">−{formatKES(quote.discount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted">{DELIVERY[delivery].label}</dt><dd className="font-semibold">{DELIVERY[delivery].fee ? formatKES(DELIVERY[delivery].fee) : "Free"}</dd></div>
              <div className="flex justify-between border-t border-line pt-3 text-base"><dt className="font-bold">Total</dt><dd className="font-display text-2xl font-black">{quote ? formatKES(quote.total) : "…"}</dd></div>
            </dl>
            {error && !error.field && <p id="checkout-error" tabIndex={-1} className="mt-4 rounded-lg bg-brand-50 p-3 text-sm font-semibold text-brand dark:bg-brand/10">{error.msg}</p>}
            <button disabled={pending || !quote || !phoneOk} className="btn-primary mt-5 w-full">
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />}
              {payment === "mpesa" ? `Pay ${quote ? formatKES(quote.total) : ""} with M-Pesa` : "Place order"}
            </button>
            <p className="mt-3 text-center text-xs text-muted">By placing your order you agree to our <Link href="/terms" className="underline">Terms</Link>.</p>
          </div>
        </aside>
      </form>
    </div>
  );
}
