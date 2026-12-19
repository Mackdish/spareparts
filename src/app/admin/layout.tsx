import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink, ShieldAlert } from "lucide-react";
import { AdminNav } from "@/components/admin/admin-nav";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { listOrders, listRequests } from "@/lib/admin-data";
import { DEMO_MODE } from "@/lib/env";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin | Clean Spares" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  if (!viewer.isAdmin)
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <ShieldAlert className="size-12 text-brand" />
        <h1 className="mt-4 text-2xl font-black">Admins only</h1>
        <p className="mt-2 text-muted">Your account doesn&apos;t have access to the dashboard.</p>
        <Link href="/" className="btn-primary mt-6">Back to the shop</Link>
      </div>
    );
  const [received, newReq] = await Promise.all([listOrders("received", 99), listRequests("new")]);
  return (
    <div className="min-h-screen bg-surface lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="no-print bg-graphite p-3 text-white lg:sticky lg:top-0 lg:h-screen lg:p-4">
        <div className="mb-3 flex items-center justify-between lg:mb-6">
          <Link href="/admin" className="font-display text-lg font-black">CLEAN<span className="text-brand">SPARES</span> <span className="text-xs font-semibold text-white/50">Admin</span></Link>
          <Link href="/" className="flex items-center gap-1 text-xs text-white/60 hover:text-white lg:hidden">Shop <ExternalLink className="size-3" /></Link>
        </div>
        <AdminNav badges={{ "/admin/orders": received.length, "/admin/requests": newReq.length }} />
        <div className="mt-6 hidden border-t border-white/10 pt-4 text-xs text-white/50 lg:block">
          <Link href="/" className="flex items-center gap-1 hover:text-white">View shop <ExternalLink className="size-3" /></Link>
          <p className="mt-2 truncate">{viewer.demo ? "Demo admin" : viewer.profile?.email ?? viewer.profile?.phone}</p>
        </div>
      </aside>
      <div className="min-w-0">
        {DEMO_MODE && <div className="no-print bg-sun px-4 py-1.5 text-center text-xs font-semibold text-graphite">Demo mode – the dashboard is open and changes are kept in memory only. Connecting Supabase locks it to admin accounts.</div>}
        <div className="no-print flex justify-end px-4 pt-3 sm:px-8"><ThemeToggle /></div>
        <main className="px-4 pb-16 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
