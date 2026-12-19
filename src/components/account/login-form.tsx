"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Mail, Smartphone } from "lucide-react";
import { normalizeKenyanPhone } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const sb = supabaseBrowser();
  const [tab, setTab] = useState<"email" | "phone">("phone");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const done = () => { router.replace(next); router.refresh(); };
  const run = async (fn: () => Promise<void>) => { setBusy(true); setMsg(null); try { await fn(); } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : "Something went wrong" }); } finally { setBusy(false); } };

  const emailSubmit = (e: React.FormEvent) => { e.preventDefault(); run(async () => {
    if (mode === "signin") {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      done();
    } else {
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
      if (error) throw error;
      if (data.session) done(); else setMsg({ ok: true, text: "Check your email to confirm your account." });
    }
  }); };

  const phoneSubmit = (e: React.FormEvent) => { e.preventDefault(); run(async () => {
    const p = normalizeKenyanPhone(phone);
    if (!p) throw new Error("Enter a valid Kenyan phone number");
    if (!otpSent) {
      const { error } = await sb.auth.signInWithOtp({ phone: p });
      if (error) throw error;
      setOtpSent(true);
      setMsg({ ok: true, text: `We sent a 6-digit code to ${p}.` });
    } else {
      const { error } = await sb.auth.verifyOtp({ phone: p, token: otp, type: "sms" });
      if (error) throw error;
      done();
    }
  }); };

  return (
    <div className="mt-6">
      <div className="grid grid-cols-2 rounded-[12px] bg-surface p-1 text-sm font-semibold">
        {(["phone", "email"] as const).map((t) => (
          <button key={t} onClick={() => { setTab(t); setMsg(null); }} className={`flex h-10 items-center justify-center gap-2 rounded-[10px] transition ${tab === t ? "bg-elevated shadow-sm" : "text-muted"}`}>
            {t === "phone" ? <Smartphone className="size-4" /> : <Mail className="size-4" />}{t === "phone" ? "Phone" : "Email"}
          </button>
        ))}
      </div>
      {tab === "phone" ? (
        <form onSubmit={phoneSubmit} className="mt-5 space-y-4">
          <div><label className="label" htmlFor="lphone">Phone number</label><input id="lphone" className="field" inputMode="tel" placeholder="07XX XXX XXX" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={otpSent} required /></div>
          {otpSent && <div><label className="label" htmlFor="otp">Verification code</label><input id="otp" className="field tracking-[.4em]" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} autoComplete="one-time-code" required /></div>}
          <button disabled={busy} className="btn-primary w-full">{busy && <Loader2 className="size-4 animate-spin" />}{otpSent ? "Verify & sign in" : "Send code"}</button>
          {otpSent && <button type="button" onClick={() => { setOtpSent(false); setOtp(""); }} className="w-full text-sm text-muted">Use a different number</button>}
        </form>
      ) : (
        <form onSubmit={emailSubmit} className="mt-5 space-y-4">
          {mode === "signup" && <div><label className="label" htmlFor="lname">Full name</label><input id="lname" className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required /></div>}
          <div><label className="label" htmlFor="lemail">Email</label><input id="lemail" type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></div>
          <div><label className="label" htmlFor="lpass">Password</label><input id="lpass" type="password" className="field" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signin" ? "current-password" : "new-password"} required /></div>
          <button disabled={busy} className="btn-primary w-full">{busy && <Loader2 className="size-4 animate-spin" />}{mode === "signin" ? "Sign in" : "Create account"}</button>
          <p className="text-center text-sm text-muted">{mode === "signin" ? "New here?" : "Have an account?"} <button type="button" onClick={() => setMode(mode === "signin" ? "signup" : "signin")} className="font-semibold text-brand">{mode === "signin" ? "Create an account" : "Sign in"}</button></p>
        </form>
      )}
      {msg && <p className={`mt-4 rounded-lg p-3 text-sm font-semibold ${msg.ok ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10" : "bg-brand-50 text-brand dark:bg-brand/10"}`}>{msg.text}</p>}
      <p className="mt-6 text-center text-xs text-muted">Phone sign-in needs an SMS provider enabled in Supabase Auth.</p>
    </div>
  );
}
