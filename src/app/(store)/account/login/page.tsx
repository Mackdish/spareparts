import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/account/login-form";
import { DEMO_MODE } from "@/lib/env";
import { getViewer } from "@/lib/viewer";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const safeNext = next?.startsWith("/") && !next.startsWith("//") ? next : "/account";
  const viewer = await getViewer();
  if (viewer.userId) redirect(safeNext);
  return (
    <div className="container-x flex max-w-md flex-col py-12 sm:py-16">
      <h1 className="text-3xl font-black">Sign in</h1>
      <p className="mt-2 text-muted">Track orders, save vehicles and addresses, and reorder in one tap.</p>
      {DEMO_MODE ? (
        <p className="mt-6 rounded-[12px] bg-sun/25 p-4 text-sm">Customer accounts switch on once Supabase is connected (see README). In demo mode your vehicles and orders are kept in this browser – see <a href="/account" className="font-semibold underline">My account</a>.</p>
      ) : (
        <LoginForm next={safeNext} />
      )}
    </div>
  );
}
