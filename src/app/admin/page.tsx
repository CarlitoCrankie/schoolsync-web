"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { AlertTriangle, ArrowRight, CalendarOff, CheckCircle2, Clock, Fingerprint, LogIn, UserX, Users, WifiOff } from "lucide-react";
import { EmptyState, PageHeader, Panel, PanelHeader, Pill, StatCard } from "@/components/app/ui";
import { useAdmin } from "@/features/admin/AdminContext";
import { ago, clock, fullName } from "@/features/school/api";
import { fmtTime } from "@/lib/format";

export default function AdminOverview() {
  const { summary: o, nouns, now, me } = useAdmin();
  const first = (me.user.name || "").split(/\s+/)[0] || "there";

  if (!o) {
    return (
      <div>
        <PageHeader eyebrow="Overview" title={`Good day, ${first}`} sub="Loading today's attendance…" />
      </div>
    );
  }
  const s = o.counts.student;
  const in_ = s.present;
  const rule = o.rules.student;
  const pcs = o.sites;
  const pcProblem = pcs.find((p) => p.health !== "online");

  return (
    <div>
      <PageHeader eyebrow="Overview" title={`Good day, ${first}`} sub={o.school_day.student ? `Today's ${nouns.students.toLowerCase()} attendance, live from your scanner.` : o.closure ? `Closed today${o.closure.note ? `: ${o.closure.note}` : ""}.` : "Not a school day."} />

      {o.needs_details > 0 && (
        <Link href="/admin/people?filter=needs" className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" /> <strong>{o.needs_details}</strong> {o.needs_details === 1 ? "person needs" : "people need"} details: a class or a parent contact.
          </span>
          <span className="flex items-center gap-1 font-semibold">
            Complete <ArrowRight className="h-4 w-4" />
          </span>
        </Link>
      )}
      {pcProblem && (
        <Link href="/admin/devices" className="mb-5 flex items-center gap-2 rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
          <WifiOff className="h-4 w-4" /> {pcProblem.label} {pcProblem.health === "offline"
            ? pcProblem.last_seen_at
              ? `was last heard from ${ago(pcProblem.last_seen_at, now.getTime())}`
              : "hasn't been heard from yet"
            : "needs attention"}. Scans wait on the PC until it&apos;s back.
        </Link>
      )}

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard index={0} label={nouns.students} value={o.people.students} icon={Users} tone="brand" sub={o.people.staff ? `${o.people.staff} staff` : undefined} />
        <StatCard index={1} label="In today" value={in_} icon={CheckCircle2} tone="emerald" sub={s.total ? `${Math.round((in_ / s.total) * 100)}% of ${nouns.students.toLowerCase()}` : undefined} />
        <StatCard index={2} label="Late" value={s.late} icon={Clock} tone="amber" sub={rule ? `after ${fmtTime(rule.late_after)}` : undefined} />
        <StatCard
          index={3}
          label="Absent"
          value={s.absent}
          icon={s.absent ? UserX : CalendarOff}
          tone={s.absent ? "rose" : "slate"}
          valueClass={s.absent ? "text-rose-600 dark:text-rose-400" : undefined}
          sub="no scan yet today"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Panel className="lg:col-span-7">
          <PanelHeader
            title="Latest scans"
            sub="As they arrive from the school PC"
            right={
              <Link href="/admin/attendance" className="flex items-center gap-1 text-xs font-semibold text-[color:var(--brand-fg)]">
                Today&apos;s register <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {o.recent_scans.length === 0 ? (
            <EmptyState icon={Fingerprint} title="No scans yet" body="They appear here within seconds of someone scanning." />
          ) : (
            <ul className="divide-y divide-line">
              {o.recent_scans.map((r, i) => (
                <motion.li key={r.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }} className="flex items-center justify-between gap-3 px-5 py-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-subtle text-[color:var(--brand-fg)]">
                      <LogIn className={r.direction === "check_out" ? "h-4 w-4 rotate-180" : "h-4 w-4"} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-heading">{r.first_name ? fullName(r) : `Unknown badge ${r.badge}`}</p>
                      <p className="text-xs text-muted">{r.grade_class ?? (r.person_type === "staff" ? "Staff" : "")}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <Pill tone={r.direction === "check_out" ? "sky" : "emerald"}>{r.direction === "check_out" ? "Left" : "Arrived"}</Pill>
                    <p className="mt-0.5 font-mono text-[11px] text-muted">{clock(r.scanned_at)}</p>
                  </div>
                </motion.li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-6 lg:col-span-5">
          <Panel>
            <PanelHeader title="Today at a glance" sub={`${nouns.students} · ${nouns.staff}`} />
            <div className="grid grid-cols-2 gap-3 p-4 text-sm">
              {(
                [
                  ["Early", s.early, o.counts.staff.early],
                  ["On time", s.on_time, o.counts.staff.on_time],
                  ["Late", s.late, o.counts.staff.late],
                  ["Absent", s.absent, o.counts.staff.absent],
                  ["Left early", s.left_early, o.counts.staff.left_early],
                  ["Left late", s.left_late, o.counts.staff.left_late],
                  ["No check-out", s.no_checkout, o.counts.staff.no_checkout],
                ] as const
              ).map(([l, a, b]) => (
                <div key={l} className="flex items-center justify-between rounded-xl bg-card-muted px-3 py-2 ring-1 ring-line">
                  <span className="text-muted">{l}</span>
                  <span className="font-mono font-semibold text-heading">
                    {a} <span className="text-faint">· {b}</span>
                  </span>
                </div>
              ))}
            </div>
          </Panel>
          <Panel>
            <PanelHeader title="Parent messages today" />
            <div className="p-5 text-sm">
              {o.messages_today.length === 0 ? (
                <p className="text-muted">None yet. Parents are messaged when their child arrives, if they have a phone or email on file.</p>
              ) : (
                <ul className="space-y-1 font-mono text-xs">
                  {o.messages_today.map((m) => (
                    <li key={`${m.channel}${m.status}`} className="flex justify-between">
                      <span className="text-body">
                        {m.channel.toUpperCase()} {m.status}
                      </span>
                      <span className="text-heading">{m.n}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
