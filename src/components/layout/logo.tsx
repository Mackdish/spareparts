import Link from "next/link";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" aria-label="Clean Spares – home" className={`flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 40 40" className="size-9 shrink-0" aria-hidden>
        <rect width="40" height="40" rx="10" fill="#C8102E" />
        <path d="M12 26.5a8.5 8.5 0 1 1 7.5-12.5" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" />
        <path d="M21 26.5h5.5a3.25 3.25 0 0 0 0-6.5h-3a3.25 3.25 0 0 1 0-6.5H29" fill="none" stroke="#FFD84A" strokeWidth="3.6" strokeLinecap="round" />
      </svg>
      <span className="font-display text-[19px] font-extrabold leading-none tracking-tight">
        CLEAN<span className="text-brand">SPARES</span>
      </span>
    </Link>
  );
}
