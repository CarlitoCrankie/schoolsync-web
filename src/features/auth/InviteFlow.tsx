"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import QRCode from "qrcode";
import { Check, KeyRound, ShieldCheck, ShieldX, Smartphone } from "lucide-react";
import { cn } from "@/lib/utils";
import { AuthShell } from "./AuthShell";
import { Banner, InstitutionMark, PrimaryButton, StepTitle, inputClass } from "./ui";
import { saveRemembered } from "./remembered";
import { ApiError, api, toInstitution, type PublicInstitution } from "@/features/school/api";

type Invite = { name: string | null; email: string; role: "super_admin" | "institution_admin" | "staff"; institution: PublicInstitution | null; totp_secret: string | null; otpauth_url: string | null };

/**
 * The one-time link a new school admin receives: choose a password and add the authenticator app.
 * The token is after "#" in the link, so it never reaches a web server; it is sent only to the API.
 */
export function InviteFlow() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [invite, setInvite] = useState<Invite | null>(null);
  const [qr, setQr] = useState("");
  const [state, setState] = useState<"loading" | "ready" | "invalid">("loading");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    const t = window.location.hash.slice(1);
    // drop the token from the address bar so it doesn't end up in history or screenshots
    history.replaceState(null, "", window.location.pathname);
    setToken(t);
    if (!t) return setState("invalid");
    api<Invite>("/auth/invite/lookup", { method: "POST", body: { token: t } })
      .then(async (i) => {
        setInvite(i);
        if (i.otpauth_url) setQr(await QRCode.toDataURL(i.otpauth_url, { margin: 1, width: 220 }));
        setState("ready");
      })
      .catch(() => setState("invalid"));
  }, []);

  const inst = invite?.institution ? toInstitution(invite.institution) : undefined;
  const owner = invite?.role === "super_admin";
  const admin = invite?.role !== "staff";
  const checks = [
    { ok: pw.length >= 12, label: "At least 12 characters" },
    { ok: pw.length > 0 && pw === pw2, label: "Both passwords match" },
    ...(admin ? [{ ok: /^\d{6}$/.test(code.replace(/\s/g, "")), label: "6-digit code from the app" }] : []),
  ];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!checks.every((c) => c.ok) || !token) return;
    setBusy(true);
    setErr("");
    try {
      const r = await api<{ institution: string | null; role: "admin" | "staff" | "owner" }>("/auth/invite/accept", { method: "POST", body: { token, password: pw, code: admin ? code.replace(/\s/g, "") : undefined } });
      if (r.role === "owner" || !r.institution) {
        // the console has its own address; they sign in there with the password and app they just set up
        window.location.replace(`${window.location.protocol}//console.${window.location.host.replace(/^www\./, "")}/login`);
        return;
      }
      saveRemembered({ institutionId: r.institution, role: r.role as "admin" | "staff" });
      router.replace(r.role === "staff" ? "/staff" : "/admin");
    } catch (ex) {
      setErr((ex as ApiError).message);
      if ((ex as ApiError).code === "invite_invalid") setState("invalid");
      setBusy(false);
    }
  }

  return (
    <AuthShell institution={inst}>
      <div className="w-full max-w-[480px]">
        <div data-brand style={{ ["--brand" as string]: inst?.brand.primary ?? "var(--primary)" }} className="overflow-hidden rounded-[26px] border border-line bg-card shadow-[0_24px_60px_-24px_rgb(10_34_89/0.35)]">
          <header className="flex items-center gap-3 border-b border-line px-5 py-4">
            {inst ? (
              <InstitutionMark inst={inst} size={40} />
            ) : (
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-navy to-brand-blue text-white">
                <ShieldCheck className="h-5 w-5" />
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate font-display text-[14px] font-semibold text-heading">{inst?.name ?? "Diamond Attendance"}</p>
              <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">{invite?.role === "staff" ? "Staff sign-in set-up" : owner ? "Owner console set-up" : "Administrator set-up"}</p>
            </div>
          </header>

          <div className="px-5 pb-6 pt-6">
            {state === "loading" && <p className="py-10 text-center text-sm text-muted">Checking your link…</p>}
            {state === "invalid" && (
              <>
                <StepTitle title="This link doesn't work" body="It may have expired (links last 7 days), been used already, or been replaced by a newer one." />
                <Banner tone="slate" icon={ShieldX}>
                  Ask Diamond Attendance to send you a new link.
                </Banner>
              </>
            )}
            {state === "ready" && invite && (
              <motion.form onSubmit={submit} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
                <StepTitle
                  title={`Welcome${invite.name ? `, ${invite.name.split(/\s+/)[0]}` : ""}`}
                  body={
                    owner
                      ? "You've been added to the Diamond Attendance owner console. Two quick steps, then you'll sign in at the console."
                      : admin
                        ? `You're the administrator for ${invite.institution?.name}. Two quick steps and you're in.`
                        : `Choose a password to see your attendance at ${invite.institution?.name}.`
                  }
                />

                <section className="space-y-3">
                  <p className="flex items-center gap-2 text-[13px] font-semibold text-heading">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-subtle text-[11px]">1</span> Choose a password
                  </p>
                  <p className="text-[12px] text-muted">
                    You&apos;ll sign in with <strong className="text-heading">{invite.email}</strong>.
                  </p>
                  <input type="password" autoComplete="new-password" className={inputClass} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password (at least 12 characters)" />
                  <input type="password" autoComplete="new-password" className={inputClass} value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder="Same password again" />
                </section>

                {admin && invite.totp_secret && (
                <section className="space-y-3">
                  <p className="flex items-center gap-2 text-[13px] font-semibold text-heading">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-subtle text-[11px]">2</span> Add your phone&apos;s authenticator app
                  </p>
                  <p className="flex items-start gap-1.5 text-[12px] text-muted">
                    <Smartphone className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      In Google Authenticator or Microsoft Authenticator, tap <strong className="text-heading">+</strong> and scan this code. You&apos;ll type the app&apos;s 6-digit code each time you sign in.
                    </span>
                  </p>
                  <div className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-white p-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {qr && <img src={qr} alt="QR code for your authenticator app" width={220} height={220} />}
                  </div>
                  <button type="button" onClick={() => setShowKey((v) => !v)} className="flex items-center gap-1.5 text-[12px] font-medium text-[color:var(--brand-fg)] hover:underline">
                    <KeyRound className="h-3.5 w-3.5" /> Can&apos;t scan? Type a setup key instead
                  </button>
                  {showKey && (
                    <p className="rounded-xl bg-card-muted px-3 py-2 text-[12px] text-muted ring-1 ring-line">
                      Choose &ldquo;Enter a setup key&rdquo;, type <span className="select-all break-all font-mono font-semibold text-heading">{invite.totp_secret.match(/.{1,4}/g)!.join(" ")}</span>, and pick <strong>Time based</strong>.
                    </p>
                  )}
                  <input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={7}
                    className={cn(inputClass, "text-center font-mono text-lg tracking-[0.4em]")}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))}
                    placeholder="000000"
                    aria-label="6-digit code from the app"
                  />
                </section>
                )}

                <ul className="space-y-1.5">
                  {checks.map((c) => (
                    <li key={c.label} className={cn("flex items-center gap-2 text-[12px]", c.ok ? "text-emerald-600 dark:text-emerald-400" : "text-muted")}>
                      <span className={cn("flex h-4 w-4 items-center justify-center rounded-full", c.ok ? "bg-emerald-500 text-white" : "bg-subtle")}>{c.ok && <Check className="h-3 w-3" strokeWidth={3} />}</span>
                      {c.label}
                    </li>
                  ))}
                </ul>
                {err && (
                  <Banner tone="rose" icon={ShieldX}>
                    {err}
                  </Banner>
                )}
                <PrimaryButton type="submit" loading={busy} disabled={busy || !checks.every((c) => c.ok)}>
                  {busy ? "Setting up…" : owner ? "Finish and go to the console" : "Finish and open my dashboard"}
                </PrimaryButton>
              </motion.form>
            )}
          </div>
        </div>
      </div>
    </AuthShell>
  );
}
