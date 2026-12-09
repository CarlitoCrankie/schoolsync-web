"use client";

import { useEffect, useState } from "react";
import { KeyRound, Plus, Power, ShieldCheck, UsersRound } from "lucide-react";
import { Button, Modal, PageHeader, Panel, PanelHeader, Pill, fieldClass, useToast } from "@/components/app/ui";
import { api, ago } from "@/features/console/api";
import { useConsole } from "@/features/console/ConsoleContext";
import { InviteBox } from "@/features/console/InviteBox";

type Owner = { id: string; name: string | null; email: string; status: "invited" | "active" | "disabled"; last_login_at: string | null; invite_expires_at: string | null };

const MESSAGE = "You've been added to the Diamond Attendance owner console. Open this link to choose your password and set up your authenticator app (it works once, for 7 days):";
const ERRORS: Record<string, string> = {
  code_mismatch: "That code doesn't match. Use the 6-digit code your authenticator app shows right now (each code works once).",
  owner_exists: "That email already has a console account.",
  not_yourself: "You can't do that to your own account.",
  last_owner: "There must always be at least one active console user.",
  owner_session_required: "Sign in to the console to add people.",
};

/** Who can sign in to this console. Everyone here has the same full access. */
export default function ConsoleUsers() {
  const toast = useToast();
  const { now } = useConsole();
  const [data, setData] = useState<{ you: string | null; owners: Owner[] } | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<{ url: string; expires: string; who: string; mailed?: { ok: boolean; to: string; error?: string } | null } | null>(null);
  const [sendEmail, setSendEmail] = useState(true);
  const [resend, setResend] = useState<Owner | null>(null);
  const [err, setErr] = useState("");

  const load = async () => setData(await api<{ you: string | null; owners: Owner[] }>("/platform/owners"));
  useEffect(() => {
    load().catch((e) => setErr(e.message));
  }, []);
  async function run(fn: () => Promise<void>) {
    setErr("");
    setBusy(true);
    try {
      await fn();
      await load();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }
  const message = (e: string) => ERRORS[e] ?? e;
  const pill = (o: Owner) =>
    o.status === "active" ? <Pill tone="emerald">Active</Pill> : o.status === "invited" ? <Pill tone="sky">{o.invite_expires_at ? "Invited" : "Invite expired"}</Pill> : <Pill tone="slate">Disabled</Pill>;

  return (
    <div>
      <PageHeader
        eyebrow="Team"
        title="Console users"
        sub="People who can sign in to this console. Everyone here has the same full access to every school, so only add people you trust with it."
        actions={
          <Button icon={Plus} onClick={() => { setAdding(true); setErr(""); }}>
            Add someone
          </Button>
        }
      />
      <div className="max-w-3xl space-y-4">
        {link && <InviteBox url={link.url} expires={link.expires} who={link.who} mailed={link.mailed} message={MESSAGE} />}
        <Panel>
          <PanelHeader title="Who has access" sub="Each person has their own password and authenticator app" right={<UsersRound className="h-4 w-4 text-faint" />} />
          <div className="divide-y divide-line">
            {!data && <p className="px-5 py-6 text-sm text-muted">Loading…</p>}
            {data?.owners.map((o) => {
              const me = o.id === data.you;
              return (
                <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-heading">
                      {o.name ?? o.email} {me && <Pill tone="slate">You</Pill>} {pill(o)}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted">
                      {o.email} · {o.last_login_at ? `last signed in ${ago(o.last_login_at, now.getTime())}` : "hasn't signed in yet"}
                    </p>
                  </div>
                  {!me && (
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="secondary" icon={KeyRound} onClick={() => setResend(o)}>
                        New link
                      </Button>
                      {o.status === "disabled" ? (
                        <Button size="sm" variant="ghost" icon={Power} disabled={busy} onClick={() => run(async () => { await api(`/platform/owners/${o.id}/enable`, { method: "POST", body: {} }); toast("Access turned back on"); })}>
                          Enable
                        </Button>
                      ) : (
                        <Button size="sm" variant="ghost" icon={Power} disabled={busy} onClick={() => run(async () => { await api(`/platform/owners/${o.id}/disable`, { method: "POST", body: {} }); toast("Access turned off. They were signed out.", "warning"); })}>
                          Disable
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Panel>
        {err && !adding && <p className="text-xs text-rose-600 dark:text-rose-400">{message(err)}</p>}
        <p className="text-xs text-muted">
          Locked out yourself? On the server: <span className="font-mono">npm run owner -- reset-password you@example.com</span> (or <span className="font-mono">reset-2fa</span>).
        </p>
      </div>

      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Add someone to the console"
        icon={ShieldCheck}
        footer={
          <>
            <Button variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button
              icon={Plus}
              disabled={busy || name.trim().length < 2 || !/\S+@\S+\.\S+/.test(email) || !/^\d{6}$/.test(code.replace(/\s/g, ""))}
              onClick={() =>
                run(async () => {
                  const r = await api<{ invite_url: string; expires_at: string; emailed?: boolean; email_error?: string }>("/platform/owners", {
                    method: "POST",
                    body: { name: name.trim(), email: email.trim(), code: code.replace(/\s/g, ""), send_email: sendEmail },
                  });
                  setLink({ url: r.invite_url, expires: r.expires_at, who: name.trim(), mailed: sendEmail ? { ok: !!r.emailed, to: email.trim(), error: r.email_error } : null });
                  setAdding(false);
                  setName("");
                  setEmail("");
                  setCode("");
                })
              }
            >
              Make invite link
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-sm text-body">They get a one-time link to choose their own password and add their own authenticator app. You never see their password.</p>
          <input className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" />
          <input className={fieldClass} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Their email (their sign-in)" />
          <div>
            <p className="mb-1.5 text-[12px] font-semibold text-heading">Confirm it&apos;s you</p>
            <input className={fieldClass + " font-mono tracking-widest"} inputMode="numeric" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} placeholder="6-digit code from your app" />
          </div>
          <label className="flex items-center gap-2 text-xs text-body">
            <input type="checkbox" className="h-4 w-4 accent-[color:var(--brand-fg)]" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} />
            Email the invite link to them (it shows here too)
          </label>
          {err && <p className="text-xs text-rose-600 dark:text-rose-400">{message(err)}</p>}
        </div>
      </Modal>

      <Modal
        open={!!resend}
        onClose={() => setResend(null)}
        title="Send a new sign-in link?"
        icon={KeyRound}
        footer={
          <>
            <Button variant="ghost" onClick={() => setResend(null)}>
              Cancel
            </Button>
            <Button
              onClick={() =>
                run(async () => {
                  const r = await api<{ invite_url: string; expires_at: string; emailed?: boolean; email_error?: string }>(`/platform/owners/${resend!.id}/invite`, {
                    method: "POST",
                    body: { send_email: sendEmail },
                  });
                  setLink({ url: r.invite_url, expires: r.expires_at, who: resend!.name ?? resend!.email, mailed: sendEmail ? { ok: !!r.emailed, to: resend!.email, error: r.email_error } : null });
                  setResend(null);
                })
              }
            >
              Make a new link
            </Button>
          </>
        }
      >
        <p className="text-sm text-body">
          For someone who forgot their password or lost their phone. Their current password and authenticator stop working straight away and they&apos;re signed out; the new link lets them set both again.
        </p>
      </Modal>
    </div>
  );
}
