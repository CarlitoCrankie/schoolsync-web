"use client";

import { useState } from "react";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { Button, fieldClass } from "@/components/app/ui";
import { api } from "@/features/console/api";

/** The public site's address, worked out from the console's own (console.example.com -> example.com). */
function siteOrigin() {
  const u = new URL(window.location.href);
  u.hostname = u.hostname.replace(/^console\./, "");
  return u.origin;
}

const ERRORS: Record<string, string> = {
  invalid_code: "That code didn't work. Use the newest code from your authenticator app (each code works once).",
  institution_disabled: "This school is disabled. Enable it first.",
  console_sign_in_required: "Sign in to the console first.",
};

/**
 * "Open school dashboard": a fresh 6-digit code, then the school's own dashboard opens in a new tab as
 * DiamondAttendance support, read-only unless "Allow changes" is ticked. Ends after an hour (or 30 minutes idle).
 */
export function OpenDashboard({ institutionId, disabled }: { institutionId: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [canEdit, setCanEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function go() {
    setBusy(true);
    setErr("");
    // open the tab now, while this still counts as the click (browsers block pop-ups opened later)
    const tab = window.open("", "_blank");
    try {
      await api(`/platform/institutions/${institutionId}/support-session`, { method: "POST", body: { code, can_edit: canEdit } });
      const url = `${siteOrigin()}/admin`;
      if (tab) tab.location.href = url;
      else window.location.href = url;
      setOpen(false);
      setCode("");
      setCanEdit(false);
    } catch (e) {
      tab?.close();
      const c = (e as { code?: string }).code ?? "";
      setErr(ERRORS[c] ?? (e as Error).message);
    }
    setBusy(false);
  }

  if (!open)
    return (
      <Button size="sm" variant="secondary" icon={ExternalLink} disabled={disabled} onClick={() => setOpen(true)} title={disabled ? "Enable the school first" : undefined}>
        Open school dashboard
      </Button>
    );

  return (
    <form
      className="w-full rounded-xl border border-line bg-card-muted p-4"
      onSubmit={(e) => {
        e.preventDefault();
        void go();
      }}
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-heading">
        <ShieldCheck className="h-4 w-4 text-[color:var(--brand-fg)]" /> Open this school&apos;s dashboard as support
      </p>
      <p className="mt-1 text-xs text-muted">
        Opens in a new tab for up to an hour. The school&apos;s activity log records that you opened it. You won&apos;t appear in their list of admins.
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-body">Code from your authenticator app</span>
          <input
            className={`${fieldClass} w-36 font-mono tracking-[0.3em]`}
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            placeholder="123456"
          />
        </label>
        <label className="flex items-center gap-2 pb-2.5 text-sm text-body">
          <input type="checkbox" checked={canEdit} onChange={(e) => setCanEdit(e.target.checked)} className="h-4 w-4 accent-[color:var(--brand-fg)]" />
          Allow changes <span className="text-xs text-muted">(otherwise view only)</span>
        </label>
        <div className="ml-auto flex gap-2 pb-0.5">
          <Button size="sm" variant="ghost" type="button" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button size="sm" icon={ExternalLink} type="submit" disabled={busy || code.length !== 6}>
            Open
          </Button>
        </div>
      </div>
      {err && <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{err}</p>}
    </form>
  );
}
