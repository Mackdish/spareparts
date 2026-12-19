"use client";
import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { Camera, CheckCircle2, Loader2, Send, X } from "lucide-react";
import { partRequestAction, type FormState } from "@/app/actions/requests";
import type { Vehicle } from "@/lib/types";

export function PartRequestForm({ vehicles, defaults }: { vehicles: Vehicle[]; defaults: { make?: string; model?: string; year?: number; chassis?: string } }) {
  const [state, action, pending] = useActionState<FormState, FormData>(partRequestAction, {});
  const [make, setMake] = useState(defaults.make ?? "");
  const [preview, setPreview] = useState<string | null>(null);
  const makes = useMemo(() => [...new Set(vehicles.map((v) => v.make))].sort(), [vehicles]);
  const models = useMemo(() => [...new Set(vehicles.filter((v) => v.make === make).map((v) => v.model))].sort(), [vehicles, make]);

  if (state.ok)
    return (
      <div className="card animate-fade-up p-8 text-center">
        <CheckCircle2 className="mx-auto size-12 text-emerald-500" />
        <h2 className="mt-3 text-2xl font-extrabold">Request received</h2>
        <p className="mt-2 text-muted">Reference <b className="font-mono text-fg">#{state.ref}</b>. Our team will call or WhatsApp you with a quote – usually within 2 working hours.</p>
        <Link href="/parts" className="btn-dark mt-6">Keep browsing</Link>
      </div>
    );

  return (
    <form action={action} className="card grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 sm:p-7">
      <div>
        <label className="label" htmlFor="make">Vehicle make</label>
        <input id="make" name="make" list="makes" className="field" value={make} onChange={(e) => setMake(e.target.value)} placeholder="e.g. Toyota" required />
        <datalist id="makes">{makes.map((m) => <option key={m} value={m} />)}</datalist>
      </div>
      <div>
        <label className="label" htmlFor="model">Model</label>
        <input id="model" name="model" list="models" defaultValue={defaults.model} className="field" placeholder="e.g. Noah, Wingroad, FRR" required />
        <datalist id="models">{models.map((m) => <option key={m} value={m} />)}</datalist>
      </div>
      <div>
        <label className="label" htmlFor="year">Year</label>
        <input id="year" name="year" inputMode="numeric" maxLength={4} defaultValue={defaults.year} className="field" placeholder="e.g. 2012" />
      </div>
      <div>
        <label className="label" htmlFor="chassis">Chassis / frame number</label>
        <input id="chassis" name="chassis" defaultValue={defaults.chassis} className="field uppercase" placeholder="e.g. NZE141-6012345" />
        <p className="mt-1 text-xs text-muted">On your logbook or the plate under the bonnet.</p>
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="description">Part description</label>
        <textarea id="description" name="description" rows={3} className="field" placeholder="e.g. Front left CV joint, the one with the ABS ring" required />
      </div>
      <div className="sm:col-span-2">
        <span className="label">Photo of the old part <span className="font-normal text-muted">(optional, helps a lot)</span></span>
        <label className="flex cursor-pointer items-center gap-4 rounded-[12px] border-2 border-dashed border-line p-4 transition hover:border-brand">
          {preview ? <img src={preview} alt="Selected" className="size-20 rounded-lg object-cover" /> : <span className="grid size-20 place-items-center rounded-lg bg-surface"><Camera className="size-7 text-muted" /></span>}
          <span className="flex-1 text-sm"><b className="block">{preview ? "Change photo" : "Take or upload a photo"}</b><span className="text-muted">JPG, PNG or HEIC · max 5 MB</span></span>
          {preview && <button type="button" onClick={(e) => { e.preventDefault(); setPreview(null); (document.getElementById("photo") as HTMLInputElement).value = ""; }} aria-label="Remove photo" className="p-2"><X className="size-4" /></button>}
          <input id="photo" name="photo" type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; setPreview(f ? URL.createObjectURL(f) : null); }} />
        </label>
      </div>
      <div>
        <label className="label" htmlFor="rname">Your name</label>
        <input id="rname" name="name" className="field" autoComplete="name" required />
      </div>
      <div>
        <label className="label" htmlFor="rphone">Phone / WhatsApp</label>
        <input id="rphone" name="phone" inputMode="tel" className="field" placeholder="07XX XXX XXX" autoComplete="tel" required />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="remail">Email <span className="font-normal text-muted">(optional)</span></label>
        <input id="remail" name="email" type="email" className="field" autoComplete="email" />
      </div>
      {state.error && <p className="rounded-lg bg-brand-50 p-3 text-sm font-semibold text-brand dark:bg-brand/10 sm:col-span-2">{state.error}</p>}
      <button disabled={pending} className="btn-primary sm:col-span-2">{pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Send request</button>
    </form>
  );
}
