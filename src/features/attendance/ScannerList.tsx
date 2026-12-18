"use client";

import { useState } from "react";
import { Check, Fingerprint, Pencil, X } from "lucide-react";
import { Pill } from "@/components/app/ui";
import { ago, scannerName, type Scanner } from "@/features/school/api";

/**
 * The fingerprint scanners a PC reads through ZKTime, one line each: name, last scan, scans today. A scanner that
 * has nothing today while another on the same PC does is flagged, so a scanner that stopped reaching ZKTime shows.
 * `rename` (optional) lets the viewer name it, e.g. "Scanner A – main gate"; an empty name goes back to the number.
 */
export function ScannerList({ scanners, now, rename }: { scanners: Scanner[] | undefined; now: number; rename?: (id: string, name: string) => Promise<void> }) {
  const list = scanners ?? [];
  const [editing, setEditing] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  if (!list.length) return <p className="text-xs text-muted">No scans received from a scanner yet.</p>;
  const busyElsewhere = list.some((s) => s.scans_today > 0);

  async function save(id: string) {
    if (!rename) return;
    setBusy(true);
    setErr("");
    try {
      await rename(id, value.trim());
      setEditing(null);
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <div>
      <ul className="divide-y divide-line rounded-xl border border-line">
        {list.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
            <Fingerprint className="h-4 w-4 shrink-0 text-faint" />
            {editing === s.id ? (
              <form
                className="flex flex-1 items-center gap-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  void save(s.id);
                }}
              >
                <input
                  autoFocus
                  maxLength={60}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder={`Scanner ${s.key}`}
                  className="min-w-0 flex-1 rounded-lg border border-line bg-card px-2 py-1 text-sm text-heading outline-none focus:border-[color:var(--brand-fg)]"
                />
                <button type="submit" disabled={busy} className="rounded-lg border border-line p-1.5 text-emerald-600 hover:bg-subtle" aria-label="Save name">
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => setEditing(null)} className="rounded-lg border border-line p-1.5 text-muted hover:bg-subtle" aria-label="Cancel">
                  <X className="h-3.5 w-3.5" />
                </button>
              </form>
            ) : (
              <>
                <span className="text-sm font-medium text-heading">{scannerName(s)}</span>
                {s.name && <span className="font-mono text-[10.5px] text-faint">ZKTime no. {s.key}</span>}
                {rename && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(s.id);
                      setValue(s.name ?? "");
                    }}
                    className="rounded p-1 text-faint hover:bg-subtle hover:text-heading"
                    aria-label={`Rename ${scannerName(s)}`}
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                )}
                <span className="ml-auto font-mono text-[11px] text-muted">
                  {s.scans_today} today · last scan {ago(s.last_scan_at, now)}
                </span>
                {s.scans_today === 0 && busyElsewhere && <Pill tone="amber">No scans today</Pill>}
              </>
            )}
          </li>
        ))}
      </ul>
      {err && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{err}</p>}
    </div>
  );
}
