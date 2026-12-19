export function InfoPage({ eyebrow, title, intro, children, updated }: { eyebrow: string; title: string; intro?: string; children: React.ReactNode; updated?: string }) {
  return (
    <div className="container-x max-w-3xl py-10 sm:py-16">
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="mt-1 text-3xl font-black sm:text-5xl">{title}</h1>
      {intro && <p className="mt-3 text-lg text-muted">{intro}</p>}
      {updated && <p className="mt-2 text-xs text-muted">Last updated: {updated}</p>}
      <div className="prose-cs mt-6">{children}</div>
    </div>
  );
}
