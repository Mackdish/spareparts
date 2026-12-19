"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { formatKES } from "@/lib/format";

interface Hit { slug: string; name: string; part_number: string; price: number; image: string; fit: string }

export function SearchBar({ autoFocus = false, onNavigate }: { autoFocus?: boolean; onNavigate?: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (q.trim().length < 2) { setHits([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        setHits((await r.json()).hits);
        setOpen(true);
      } catch {} finally { setLoading(false); }
    }, 180);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    setOpen(false);
    onNavigate?.();
    router.push(`/parts?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <div ref={box} className="relative w-full">
      <form onSubmit={submit} role="search">
        <label htmlFor="site-search" className="sr-only">Search parts</label>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
        <input
          id="site-search"
          autoFocus={autoFocus}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => hits.length && setOpen(true)}
          placeholder="Part name, OEM number or chassis (e.g. NZE141)"
          className="h-11 w-full rounded-full border border-line bg-surface pl-10 pr-10 text-[15px] outline-none transition focus:border-brand focus:bg-elevated focus:ring-4 focus:ring-[var(--ring)]"
          autoComplete="off"
          enterKeyHint="search"
        />
        {loading && <Loader2 className="absolute right-3.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted" />}
      </form>
      {open && q.trim().length >= 2 && (
        <div className="absolute inset-x-0 top-[calc(100%+6px)] z-50 animate-fade-in overflow-hidden rounded-[12px] border border-line bg-elevated shadow-2xl">
          {hits.length === 0 ? (
            <div className="p-4 text-sm text-muted">
              No match for “{q}”. <Link href="/request-part" className="font-semibold text-brand" onClick={() => { setOpen(false); onNavigate?.(); }}>Request this part →</Link>
            </div>
          ) : (
            <ul>
              {hits.map((h) => (
                <li key={h.slug}>
                  <Link href={`/product/${h.slug}`} onClick={() => { setOpen(false); onNavigate?.(); }} className="flex items-center gap-3 px-3 py-2.5 hover:bg-surface">
                    <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-well"><img src={h.image} alt="" className="size-9" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{h.name}</span>
                      <span className="block text-xs text-muted">{h.part_number}{h.fit === "fits" && <span className="ml-2 font-semibold text-emerald-600">✓ Fits your vehicle</span>}</span>
                    </span>
                    <span className="text-sm font-bold">{formatKES(h.price)}</span>
                  </Link>
                </li>
              ))}
              <li><button onClick={submit} className="w-full border-t border-line px-3 py-3 text-left text-sm font-semibold text-brand hover:bg-surface">See all results for “{q}”</button></li>
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
