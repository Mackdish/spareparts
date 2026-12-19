"use client";
import { useState } from "react";

export function Tabs({ tabs }: { tabs: { id: string; label: string; content: React.ReactNode }[] }) {
  const [active, setActive] = useState(tabs[0].id);
  return (
    <div>
      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-line scrollbar-none">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={active === t.id} onClick={() => setActive(t.id)}
            className={`relative shrink-0 px-4 py-3 text-sm font-semibold transition ${active === t.id ? "text-fg" : "text-muted hover:text-fg"}`}>
            {t.label}
            {active === t.id && <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-brand" />}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.id} role="tabpanel" hidden={active !== t.id} className="animate-fade-in py-6">{t.content}</div>
      ))}
    </div>
  );
}
