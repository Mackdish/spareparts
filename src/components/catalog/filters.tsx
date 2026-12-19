"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Loader2, SlidersHorizontal, X } from "lucide-react";

interface Opt { value: string; label: string; count?: number }

export function Filters({ brands, grades, categories, hasGarage, garageLabel, hideCategory }: { brands: Opt[]; grades: Opt[]; categories: Opt[]; hasGarage: boolean; garageLabel?: string; hideCategory?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; }, [open]);

  const apply = () => {
    if (!form.current) return;
    const fd = new FormData(form.current);
    const next = new URLSearchParams();
    const q = sp.get("q"); if (q) next.set("q", q);
    const sort = sp.get("sort"); if (sort) next.set("sort", sort);
    for (const [k, v] of fd.entries()) if (String(v).trim()) next.append(k, String(v));
    start(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  };
  const reset = () => {
    const next = new URLSearchParams();
    const q = sp.get("q"); if (q) next.set("q", q);
    start(() => router.replace(`${pathname}?${next}`, { scroll: false }));
    setTimeout(() => form.current?.reset(), 0);
  };
  const activeCount = ["brand", "grade", "min", "max", "stock", "fit", "category"].reduce((a, k) => a + sp.getAll(k).length, 0);

  const Group = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <fieldset className="border-b border-line py-4 first:pt-0">
      <legend className="mb-2.5 text-sm font-bold">{title}</legend>
      {children}
    </fieldset>
  );
  const Check = ({ name, o }: { name: string; o: Opt }) => (
    <label className="flex cursor-pointer items-center gap-2.5 py-1.5 text-sm">
      <input type="checkbox" name={name} value={o.value} defaultChecked={sp.getAll(name).includes(o.value)} onChange={apply} className="size-4 accent-[#C8102E]" />
      <span className="flex-1">{o.label}</span>
      {o.count != null && <span className="text-xs text-muted">{o.count}</span>}
    </label>
  );

  const body = (
    <form ref={form} onSubmit={(e) => { e.preventDefault(); apply(); setOpen(false); }} key={sp.toString()}>
      <Group title="Vehicle fit">
        {hasGarage ? (
          <label className="flex cursor-pointer items-start gap-2.5 text-sm">
            <input type="checkbox" name="fit" value="1" defaultChecked={sp.get("fit") === "1"} onChange={apply} className="mt-0.5 size-4 accent-[#C8102E]" />
            <span>Only parts that fit my <b>{garageLabel}</b></span>
          </label>
        ) : (
          <p className="text-sm text-muted">Select a vehicle in <b>My Garage</b> to filter by fit.</p>
        )}
      </Group>
      {!hideCategory && categories.length > 0 && <Group title="Category">{categories.map((o) => <Check key={o.value} name="category" o={o} />)}</Group>}
      <Group title="Grade">{grades.map((o) => <Check key={o.value} name="grade" o={o} />)}</Group>
      <Group title="Price (Ksh)">
        <div className="flex items-center gap-2">
          <input name="min" inputMode="numeric" placeholder="Min" defaultValue={sp.get("min") ?? ""} onBlur={apply} className="field h-10 px-3 text-sm" />
          <span className="text-muted">–</span>
          <input name="max" inputMode="numeric" placeholder="Max" defaultValue={sp.get("max") ?? ""} onBlur={apply} className="field h-10 px-3 text-sm" />
        </div>
      </Group>
      <Group title="Availability">
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <input type="checkbox" name="stock" value="1" defaultChecked={sp.get("stock") === "1"} onChange={apply} className="size-4 accent-[#C8102E]" /> In stock only
        </label>
      </Group>
      <Group title="Brand"><div className="max-h-64 overflow-y-auto pr-1">{brands.map((o) => <Check key={o.value} name="brand" o={o} />)}</div></Group>
      {activeCount > 0 && <button type="button" onClick={reset} className="mt-4 text-sm font-semibold text-brand">Clear all filters</button>}
    </form>
  );

  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-outline btn-sm justify-self-start lg:hidden">
        <SlidersHorizontal className="size-4" /> Filters {activeCount > 0 && <span className="grid size-5 place-items-center rounded-full bg-brand text-[11px] text-white">{activeCount}</span>}
      </button>
      <aside className="hidden lg:block">
        <div className="sticky top-32">
          <div className="mb-4 flex items-center justify-between"><h2 className="text-base font-extrabold">Filters</h2>{pending && <Loader2 className="size-4 animate-spin text-muted" />}</div>
          {body}
        </div>
      </aside>
      {open && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <button aria-label="Close" className="absolute inset-0 animate-fade-in bg-black/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[88vh] animate-fade-up flex-col rounded-t-[20px] bg-bg">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="text-lg font-extrabold">Filters</h2>
              <button onClick={() => setOpen(false)} aria-label="Close" className="rounded-full p-2 hover:bg-surface"><X className="size-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4">{body}</div>
            <div className="border-t border-line p-4"><button onClick={() => setOpen(false)} className="btn-primary w-full">{pending ? <Loader2 className="size-4 animate-spin" /> : "Show results"}</button></div>
          </div>
        </div>
      )}
    </>
  );
}

export function SortSelect() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="hidden text-muted sm:inline">Sort</span>
      <select
        value={sp.get("sort") ?? "popular"}
        onChange={(e) => { const n = new URLSearchParams(sp); n.set("sort", e.target.value); n.delete("page"); router.replace(`${pathname}?${n}`, { scroll: false }); }}
        className="h-10 rounded-[12px] border border-line bg-elevated px-3 text-sm font-semibold outline-none focus:border-brand"
      >
        <option value="popular">Most popular</option>
        <option value="price-asc">Price: low to high</option>
        <option value="price-desc">Price: high to low</option>
        <option value="newest">Newest</option>
      </select>
    </label>
  );
}
