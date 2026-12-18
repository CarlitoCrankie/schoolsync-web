"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Cpu, Fingerprint, History } from "lucide-react";
import { EmptyState, Modal, Pill, StatusPill } from "@/components/app/ui";
import { api, clock, fullName, type PersonScans as Data, type ScanDirection } from "@/features/school/api";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const COUNTED: Record<ScanDirection, { label: string; tone: "emerald" | "sky" | "slate" | "amber" }> = {
  check_in: { label: "Arrival", tone: "emerald" },
  check_out: { label: "Departure", tone: "sky" },
  duplicate: { label: "Repeat", tone: "slate" },
  pending: { label: "Processing", tone: "amber" },
};

const exact = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" });

/**
 * The drill-down behind a row on the attendance page: every scan of one person, day by day, with the scanner it
 * came from. The chosen day is open; the other days of the week show their totals and open on a click.
 */
export function PersonScans({ personId, date, onClose }: { personId: string | null; date: string; onClose: () => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [days, setDays] = useState(7);
  const [open, setOpen] = useState<Set<string>>(new Set([date]));

  useEffect(() => {
    if (!personId) return;
    let stop = false;
    setErr("");
    api<Data>(`/school/people/${personId}/scans?date=${date}&days=${days}`)
      .then((d) => !stop && setData(d))
      .catch((e) => !stop && setErr(e.message));
    return () => {
      stop = true;
    };
  }, [personId, date, days]);

  useEffect(() => {
    setOpen(new Set([date]));
    setDays(7);
    setData(null);
  }, [personId, date]);

  const toggle = (d: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(d)) n.delete(d);
      else n.add(d);
      return n;
    });

  const p = data?.person;
  return (
    <Modal open={!!personId} onClose={onClose} title={p ? fullName(p) : "Scans"} icon={Fingerprint} wide>
      {err ? (
        <p className="text-sm text-rose-600 dark:text-rose-400">{err}</p>
      ) : !data ? (
        <EmptyState icon={History} title="Loading…" />
      ) : (
        <div className="space-y-3">
          <p className="text-xs text-muted">
            <span className="font-mono">{p!.unique_code}</span>
            {p!.grade_class ? ` · ${p!.grade_class}` : p!.title ? ` · ${p!.title}` : ""} · every scan from {fmtDate(data.from)} to {fmtDate(data.to)}
          </p>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {data.days.map((d) => {
              const isOpen = open.has(d.day);
              return (
                <li key={d.day}>
                  <button type="button" onClick={() => toggle(d.day)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-subtle/60">
                    <ChevronDown className={cn("h-4 w-4 shrink-0 text-faint transition-transform", !isOpen && "-rotate-90")} />
                    <span className="w-28 shrink-0 text-sm font-semibold text-heading">{fmtDate(d.day)}</span>
                    <span className="flex-1 font-mono text-xs text-body">
                      In {clock(d.first_in)} · Out {clock(d.last_out)}
                    </span>
                    <span className="hidden text-xs text-muted sm:inline">
                      {d.scans.length} scan{d.scans.length === 1 ? "" : "s"}
                    </span>
                    {d.status ? <StatusPill status={d.status} /> : d.scans.length === 0 ? <Pill tone="slate">No scans</Pill> : null}
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-3">
                      {d.scans.length === 0 ? (
                        <p className="py-2 pl-7 text-xs text-muted">No scans this day.</p>
                      ) : (
                        <table className="ml-7 w-[calc(100%-1.75rem)] text-sm">
                          <thead>
                            <tr className="text-left text-[10.5px] uppercase tracking-wide text-muted">
                              <th className="py-1.5 font-semibold">Time</th>
                              <th className="py-1.5 font-semibold">Scanner</th>
                              <th className="py-1.5 font-semibold">Counted as</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line">
                            {d.scans.map((s, i) => (
                              <tr key={i}>
                                <td className="py-1.5 font-mono text-xs text-heading">{exact(s.at)}</td>
                                <td className="py-1.5 text-xs text-body">
                                  <span className="inline-flex items-center gap-1">
                                    <Cpu className="h-3 w-3 text-faint" /> {s.scanner}
                                  </span>
                                  {s.pc && <span className="text-faint"> · {s.pc}</span>}
                                </td>
                                <td className="py-1.5">
                                  <Pill tone={COUNTED[s.direction].tone}>{COUNTED[s.direction].label}</Pill>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="text-[11px] text-muted">
            &quot;Repeat&quot; is a scan within a few minutes of the one before: it&apos;s kept, but doesn&apos;t count again.
          </p>
          {days < 31 && (
            <div className="flex justify-center">
              <button type="button" onClick={() => setDays(31)} className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-body hover:bg-subtle">
                Show the last 31 days
              </button>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
