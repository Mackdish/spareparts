"use client";
import { useActionState } from "react";
import { Loader2, Upload } from "lucide-react";
import { importProductsAction, type ImportState } from "@/app/admin/actions";

export function ImportForm() {
  const [state, action, pending] = useActionState<ImportState, FormData>(importProductsAction, {});
  return (
    <form action={action} className="space-y-3 text-sm">
      <input name="file" type="file" accept=".csv,text/csv" required className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-surface file:px-3 file:py-2 file:font-semibold" />
      <button disabled={pending} className="btn-primary btn-sm">{pending ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />} Import CSV</button>
      {state.error && <p className="font-semibold text-brand">{state.error}</p>}
      {state.ok && (
        <div className="rounded-lg bg-emerald-50 p-3 dark:bg-emerald-500/10">
          <p className="font-semibold text-emerald-700 dark:text-emerald-300">{state.created} created · {state.updated} updated</p>
          {!!state.errors?.length && <ul className="mt-2 list-disc pl-5 text-xs text-amber-700">{state.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>}
        </div>
      )}
    </form>
  );
}
