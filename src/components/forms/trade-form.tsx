"use client";
import { useActionState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { tradeApplicationAction, type FormState } from "@/app/actions/requests";

export function TradeForm({ defaults }: { defaults: { name?: string; phone?: string; email?: string } }) {
  const [state, action, pending] = useActionState<FormState, FormData>(tradeApplicationAction, {});
  if (state.ok)
    return (
      <div className="card animate-fade-up p-8 text-center">
        <CheckCircle2 className="mx-auto size-12 text-emerald-500" />
        <h2 className="mt-3 text-2xl font-extrabold">Application received</h2>
        <p className="mt-2 text-muted">We&apos;ll review your details and call you within one working day. Once approved, sign in to see trade prices across the store.</p>
      </div>
    );
  return (
    <form action={action} className="card grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 sm:p-7">
      <h2 className="text-xl font-extrabold sm:col-span-2">Apply for a trade account</h2>
      <div className="sm:col-span-2"><label className="label" htmlFor="business_name">Business / garage name</label><input id="business_name" name="business_name" className="field" required /></div>
      <div><label className="label" htmlFor="contact_name">Contact person</label><input id="contact_name" name="contact_name" defaultValue={defaults.name} className="field" required /></div>
      <div><label className="label" htmlFor="tphone">Phone</label><input id="tphone" name="phone" defaultValue={defaults.phone} inputMode="tel" placeholder="07XX XXX XXX" className="field" required /></div>
      <div><label className="label" htmlFor="temail">Email</label><input id="temail" name="email" type="email" defaultValue={defaults.email} className="field" /></div>
      <div><label className="label" htmlFor="location">Location</label><input id="location" name="location" placeholder="e.g. Industrial Area, Nairobi" className="field" required /></div>
      <div>
        <label className="label" htmlFor="business_type">Business type</label>
        <select id="business_type" name="business_type" className="field"><option>Garage / mechanic</option><option>Fleet owner</option><option>Matatu / PSV operator</option><option>Spare parts reseller</option><option>Other</option></select>
      </div>
      <div>
        <label className="label" htmlFor="monthly_volume">Expected monthly spend</label>
        <select id="monthly_volume" name="monthly_volume" className="field"><option>Under Ksh 50k</option><option>Ksh 50k – 100k</option><option>Ksh 100k – 300k</option><option>Over Ksh 300k</option></select>
      </div>
      <div className="sm:col-span-2"><label className="label" htmlFor="kra_pin">KRA PIN <span className="font-normal text-muted">(optional, for invoices)</span></label><input id="kra_pin" name="kra_pin" className="field uppercase" placeholder="P051234567X" /></div>
      <div className="sm:col-span-2"><label className="label" htmlFor="tnotes">Vehicles you mostly work on</label><textarea id="tnotes" name="notes" rows={2} className="field" placeholder="e.g. Probox, Fielder, NQR trucks" /></div>
      {state.error && <p className="rounded-lg bg-brand-50 p-3 text-sm font-semibold text-brand dark:bg-brand/10 sm:col-span-2">{state.error}</p>}
      <button disabled={pending} className="btn-primary sm:col-span-2">{pending && <Loader2 className="size-4 animate-spin" />} Submit application</button>
    </form>
  );
}
