"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Car, Package } from "lucide-react";
import { useGarage } from "@/components/garage/garage-context";

export function DemoAccount() {
  const { saved, select, setOpen } = useGarage();
  const [orders, setOrders] = useState<string[]>([]);
  useEffect(() => { try { setOrders(JSON.parse(localStorage.getItem("cs_my_orders") || "[]")); } catch {} }, []);
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section className="card p-5">
        <h2 className="flex items-center gap-2 font-extrabold"><Package className="size-5 text-brand" /> Orders from this device</h2>
        {orders.length ? (
          <ul className="mt-3 divide-y divide-line">{orders.map((o) => <li key={o} className="flex items-center justify-between py-2.5"><span className="font-mono font-semibold">{o}</span><Link href={`/track?order=${o}`} className="text-sm font-semibold text-brand">Track →</Link></li>)}</ul>
        ) : <p className="mt-3 text-sm text-muted">No orders yet.</p>}
      </section>
      <section className="card p-5">
        <h2 className="flex items-center gap-2 font-extrabold"><Car className="size-5 text-brand" /> Saved vehicles</h2>
        {saved.length ? (
          <ul className="mt-3 divide-y divide-line">{saved.map((s) => <li key={s.vehicleId + s.year} className="flex items-center justify-between py-2.5"><span><b>{s.make} {s.model} {s.year}</b><span className="block text-xs text-muted">{s.engine} · {s.chassis}</span></span><button onClick={() => select(s)} className="text-sm font-semibold text-brand">Shop</button></li>)}</ul>
        ) : <button onClick={() => setOpen(true)} className="btn-outline btn-sm mt-3">Add a vehicle</button>}
      </section>
    </div>
  );
}
