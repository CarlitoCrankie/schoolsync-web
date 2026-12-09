"use client";

import { useState } from "react";
import { Check, Copy, KeyRound } from "lucide-react";
import { Button } from "@/components/app/ui";

/** A one-time invite link, shown once, with copy and WhatsApp buttons. */
export function InviteBox({ url, expires, who, message, mailed }: { url: string; expires: string; who: string; message: string; mailed?: { ok: boolean; to: string; error?: string } | null }) {
  const [copied, setCopied] = useState(false);
  const wa = `https://wa.me/?text=${encodeURIComponent(`${message} ${url}`)}`;
  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
      <p className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
        <KeyRound className="h-4 w-4" /> Invite link for {who}, shown once
      </p>
      {mailed && (
        <p className={mailed.ok ? "mt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300" : "mt-2 text-xs font-semibold text-rose-700 dark:text-rose-300"}>
          {mailed.ok ? `Emailed to ${mailed.to}. You can also send it yourself:` : `Couldn't email it (${mailed.error ?? "unknown error"}). Send it yourself:`}
        </p>
      )}
      <p className="mt-2 break-all rounded-lg bg-white/70 px-2.5 py-2 font-mono text-[11.5px] text-heading dark:bg-black/20">{url}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          icon={copied ? Check : Copy}
          onClick={() => {
            navigator.clipboard?.writeText(url);
            setCopied(true);
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </Button>
        <a href={wa} target="_blank" rel="noreferrer">
          <Button size="sm" variant="secondary">
            Send on WhatsApp
          </Button>
        </a>
      </div>
      <p className="mt-2 text-xs text-amber-800 dark:text-amber-200/80">
        Works once, until {new Date(expires).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })}. Send it only to {who}: whoever opens it first sets the password.
      </p>
    </div>
  );
}
