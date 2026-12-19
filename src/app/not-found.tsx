import Link from "next/link";
import { Logo } from "@/components/layout/logo";

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
      <Logo />
      <p className="mt-10 font-display text-7xl font-black text-brand">404</p>
      <h1 className="mt-2 text-2xl font-black">This page has gone for servicing</h1>
      <p className="mt-2 text-muted">The link may be old, or the part may have moved.</p>
      <div className="mt-6 flex gap-3"><Link href="/" className="btn-primary">Go home</Link><Link href="/parts" className="btn-outline">Browse parts</Link></div>
    </div>
  );
}
