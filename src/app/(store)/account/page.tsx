import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Car, LogOut, MapPin, Package, Trash2, User } from "lucide-react";
import { addAddressAction, deleteAddressAction, deleteSavedVehicleAction, signOutAction, updateProfileAction } from "@/app/actions/account";
import { DemoAccount } from "@/components/account/demo-account";
import { ReorderButton } from "@/components/account/reorder-button";
import { getCatalogFor } from "@/lib/catalog";
import { COUNTIES, STATUS_LABEL } from "@/lib/config";
import { DEMO_MODE } from "@/lib/env";
import { formatDate, formatKES, slugify } from "@/lib/format";
import { effectivePrice } from "@/lib/pricing";
import { supabaseServer } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "My account", robots: { index: false } };

export default async function AccountPage() {
  const viewer = await getViewer();
  if (DEMO_MODE)
    return (
      <div className="container-x py-10">
        <h1 className="text-3xl font-black">My account</h1>
        <p className="mb-6 mt-2 text-sm text-muted">Demo mode: sign-in is disabled until Supabase is connected. Here&apos;s what this browser remembers.</p>
        <DemoAccount />
      </div>
    );
  if (!viewer.userId) redirect("/account/login");

  const sb = await supabaseServer();
  const [{ data: orders }, { data: vehicles }, { data: addresses }, catalog] = await Promise.all([
    sb.from("orders").select("id, order_number, status, total, created_at, order_items(product_id, name, quantity)").order("created_at", { ascending: false }).limit(25),
    sb.from("saved_vehicles").select("id, year, vehicles(id, make, model, engine, chassis_code)").order("created_at", { ascending: false }),
    sb.from("addresses").select("*").order("created_at"),
    getCatalogFor(viewer),
  ]);
  const p = viewer.profile;

  return (
    <div className="container-x py-8 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black">Hi{p?.full_name ? `, ${p.full_name.split(" ")[0]}` : ""}</h1>
          <p className="mt-1 text-sm text-muted">{p?.email ?? p?.phone}{viewer.isTrade && <span className="chip ml-2 bg-sun text-graphite">Trade account</span>}</p>
        </div>
        <form action={signOutAction}><button className="btn-outline btn-sm"><LogOut className="size-4" /> Sign out</button></form>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="card p-5">
          <h2 className="flex items-center gap-2 font-extrabold"><Package className="size-5 text-brand" /> Order history</h2>
          {orders?.length ? (
            <ul className="mt-3 divide-y divide-line">
              {orders.map((o) => {
                const items = (o.order_items as { product_id: string | null; name: string; quantity: number }[]);
                const reorder = items.flatMap((i) => {
                  const prod = catalog.products.find((x) => x.id === i.product_id);
                  return prod && prod.stock_qty > 0 ? [{ productId: prod.id, slug: prod.slug, name: prod.name, part_number: prod.part_number, image: prod.images[0] ?? "", price: effectivePrice(prod), quantity: i.quantity }] : [];
                });
                return (
                  <li key={o.id} className="flex flex-wrap items-center gap-3 py-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold"><span className="font-mono">{o.order_number}</span> <span className="chip ml-1 bg-surface text-muted">{STATUS_LABEL[o.status]}</span></p>
                      <p className="truncate text-xs text-muted">{formatDate(o.created_at)} · {items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</p>
                    </div>
                    <p className="font-bold">{formatKES(Number(o.total))}</p>
                    <div className="flex gap-2"><Link href={`/track?order=${o.order_number}`} className="btn-outline btn-sm">Track</Link><ReorderButton items={reorder} /></div>
                  </li>
                );
              })}
            </ul>
          ) : <p className="mt-3 text-sm text-muted">No orders yet. <Link href="/parts" className="font-semibold text-brand">Start shopping →</Link></p>}
        </section>

        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-extrabold"><Car className="size-5 text-brand" /> Saved vehicles</h2>
            {vehicles?.length ? (
              <ul className="mt-3 divide-y divide-line">
                {vehicles.map((sv) => {
                  const v = sv.vehicles as unknown as { make: string; model: string; engine: string; chassis_code: string };
                  return (
                    <li key={sv.id} className="flex items-center justify-between py-2.5">
                      <Link href={`/parts/${slugify(v.make)}/${slugify(v.model)}`}><b>{v.make} {v.model} {sv.year}</b><span className="block text-xs text-muted">{v.engine} · {v.chassis_code}</span></Link>
                      <form action={deleteSavedVehicleAction}><input type="hidden" name="id" value={sv.id} /><button aria-label="Remove" className="p-2 text-muted hover:text-brand"><Trash2 className="size-4" /></button></form>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="mt-3 text-sm text-muted">Vehicles you pick in My Garage are saved here.</p>}
          </section>

          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-extrabold"><MapPin className="size-5 text-brand" /> Saved addresses</h2>
            <ul className="mt-3 divide-y divide-line">
              {(addresses ?? []).map((a) => (
                <li key={a.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span><b>{a.label}</b> – {a.town}, {a.county}{a.landmark && <span className="block text-xs text-muted">{a.landmark}</span>}</span>
                  <form action={deleteAddressAction}><input type="hidden" name="id" value={a.id} /><button aria-label="Delete address" className="p-2 text-muted hover:text-brand"><Trash2 className="size-4" /></button></form>
                </li>
              ))}
            </ul>
            <details className="mt-2">
              <summary className="cursor-pointer text-sm font-semibold text-brand">+ Add address</summary>
              <form action={addAddressAction} className="mt-3 grid gap-2">
                <input name="label" placeholder="Label (Home, Garage…)" className="field h-11" />
                <select name="county" className="field h-11" defaultValue="Nairobi">{COUNTIES.map((c) => <option key={c}>{c}</option>)}</select>
                <input name="town" placeholder="Town / estate" className="field h-11" required />
                <input name="landmark" placeholder="Landmark" className="field h-11" />
                <button className="btn-dark btn-sm">Save address</button>
              </form>
            </details>
          </section>

          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-extrabold"><User className="size-5 text-brand" /> Profile</h2>
            <form action={updateProfileAction} className="mt-3 grid gap-2">
              <input name="full_name" defaultValue={p?.full_name ?? ""} placeholder="Full name" className="field h-11" />
              <input name="phone" defaultValue={p?.phone ?? ""} placeholder="Phone" inputMode="tel" className="field h-11" />
              <input name="business_name" defaultValue={p?.business_name ?? ""} placeholder="Business name (optional)" className="field h-11" />
              <button className="btn-dark btn-sm">Save profile</button>
            </form>
            {!viewer.isTrade && <Link href="/trade" className="mt-3 block text-sm font-semibold text-brand">Mechanic or garage? Apply for trade pricing →</Link>}
          </section>
        </div>
      </div>
    </div>
  );
}
