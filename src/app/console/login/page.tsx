"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { AlertCircle, Eye, EyeOff, Loader2, Lock, ShieldCheck } from "lucide-react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { DiamondMark } from "@/features/console/ConsoleContext";
import { inputClass } from "@/features/auth/ui";
import { api, ApiError } from "@/features/console/api";
import { useQueryParam } from "@/lib/useQuery";

/** Owner sign-in: email + password, then the 6-digit code from the authenticator app. Checked by the API. */
export default function ConsoleLogin() {
  const router = useRouter();
  const reason = useQueryParam("reason");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needCode, setNeedCode] = useState(false);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Console sign in — Diamond Attendance";
    api("/auth/me").then(() => router.replace("/")).catch(() => undefined);
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api("/auth/login", { method: "POST", body: { email: email.trim(), password, code: needCode ? code.trim() : undefined } });
      router.replace("/");
    } catch (err) {
      const ex = err as ApiError;
      if (ex.code === "code_required") {
        setNeedCode(true);
      } else {
        setError(ex.message);
        if (needCode && ex.code === "invalid_credentials") setError("That code didn't work. Wait for the next one and try again.");
      }
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-surface px-4">
      <div aria-hidden className="bg-grid absolute inset-0 opacity-70" />
      <motion.div aria-hidden className="absolute -top-40 left-1/2 h-[480px] w-[480px] -translate-x-1/2 rounded-full bg-brand-blue/20 blur-3xl" animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 10, repeat: Infinity }} />
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>

      <motion.form onSubmit={submit} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="relative w-full max-w-sm rounded-2xl border border-line bg-card p-7 shadow-xl">
        <div className="flex flex-col items-center text-center">
          <DiamondMark size={48} />
          <h1 className="mt-4 font-display text-xl font-bold text-heading">Owner console</h1>
          <p className="mt-1 text-sm text-muted">Diamond Attendance staff only</p>
        </div>

        {reason === "expired" && (
          <p className="mt-5 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">You were signed out after 30 minutes of inactivity.</p>
        )}
        {error && (
          <p className="mt-5 flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            <AlertCircle className="h-3.5 w-3.5" /> {error}
          </p>
        )}

        <label className={needCode ? "hidden" : "mt-5 block"}>
          <span className="mb-1.5 block text-[12px] font-semibold text-body">Work email</span>
          <input className={inputClass} type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@diamondattendance.com" required />
        </label>
        <label className={needCode ? "hidden" : "mt-4 block"}>
          <span className="mb-1.5 block text-[12px] font-semibold text-body">Password</span>
          <div className="relative">
            <input className={inputClass + " pr-10"} type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-faint hover:text-heading" aria-label={show ? "Hide password" : "Show password"}>
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </label>

        {needCode && (
          <label className="mt-5 block">
            <span className="mb-1.5 block text-[12px] font-semibold text-body">Code from your authenticator app</span>
            <input
              className={inputClass + " text-center font-mono text-lg tracking-[0.4em]"}
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={7}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))}
              placeholder="000000"
              required
            />
            <button type="button" onClick={() => { setNeedCode(false); setCode(""); setError(""); }} className="mt-2 text-[11px] text-muted underline">
              Use a different account
            </button>
          </label>
        )}

        <button type="submit" disabled={busy} className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-brand-blue py-3 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-70">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />} {needCode ? "Verify" : "Sign in"}
        </button>

        <p className="mt-5 flex items-start gap-1.5 text-[11px] text-faint">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Every action here is logged. Owner accounts are created on the server; ask the platform administrator.
        </p>
      </motion.form>
    </div>
  );
}
