"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { AlertTriangle, ArrowRight, Building2, CheckCircle2, Fingerprint, Plus, Users, WifiOff } from "lucide-react";
import { Button, EmptyState, Panel, PanelHeader, Pill, StatCard } from "@/components/app/ui";
import { InstitutionMark } from "@/features/auth/ui";
import { useConsole } from "@/features/console/ConsoleContext";
import { HEALTH, ago, api, markOf, typeLabel, type Overview } from "@/features/console/api";
import { cn } from "@/lib/utils";

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

export default function ConsoleOverview() {
  const { owner, institutions, now } = useConsole();
  const [ov, setOv] = useState<Overview | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = () =>
      api<Overview>("/platform/overview")
        .then((o) => {
          setOv(o);
          setError("");
        })
        .catch((e) => setError(e.message));
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, []);

  const name = owner.name || owner.email.split("@")[0];
  const active = (institutions ?? []).filter((i) => i.status === "active");
  const total = ov ? ov.people.total : 0;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[color:var(--brand-fg)]">Network overview</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-heading sm:text-3xl">Welcome back, {name.charAt(0).toUpperCase() + name.slice(1)}</h1>
          <p className="mt-1 text-sm text-muted">Every active institution on Diamond Attendance, live.</p>
        </div>
        <Link href="/institutions?new=1">
          <Button icon={Plus}>Onboard institution</Button>
        </Link>
      </div>

      {error && <p className="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          index={0}
          label="Institutions"
          value={ov?.institutions.active ?? "…"}
          icon={Building2}
          tone="brand"
          sub={ov ? `${plural(ov.institutions.schools, "school")} · ${plural(ov.institutions.active - ov.institutions.schools, "organisation")}${ov.institutions.disabled ? ` · ${ov.institutions.disabled} disabled` : ""}` : undefined}
        />
        <StatCard index={1} label="People enrolled" value={ov ? total.toLocaleString() : "…"} icon={Users} tone="sky" sub={ov ? `${ov.people.students} students · ${ov.people.staff} staff` : undefined} />
        <StatCard index={2} label="Checked in today" value={ov ? ov.today.checked_in.toLocaleString() : "…"} icon={CheckCircle2} tone="emerald" sub={ov && total ? `${Math.round((ov.today.checked_in / total) * 100)}% of everyone` : undefined} />
        <StatCard
          index={3}
          label="School PCs online"
          value={ov ? `${ov.sites.online}/${ov.sites.total}` : "…"}
          icon={Fingerprint}
          tone={ov && ov.sites.online < ov.sites.total ? "rose" : "emerald"}
          sub={ov ? (ov.attention.length ? `${ov.attention.length} need attention` : ov.sites.total ? "All healthy" : "None set up yet") : undefined}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Panel className="lg:col-span-8">
          <PanelHeader
            title="Active institutions"
            sub="Today"
            right={
              <Link href="/institutions" className="flex items-center gap-1 text-xs font-semibold text-[color:var(--brand-fg)]">
                Manage <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          {institutions && active.length === 0 ? (
            <EmptyState icon={Building2} title="No institutions yet" body="Onboard your first school or organisation to see it here." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wide text-muted">
                    <th className="px-5 py-2.5 font-semibold">Institution</th>
                    <th className="px-3 py-2.5 font-semibold">People</th>
                    <th className="px-3 py-2.5 font-semibold">In today</th>
                    <th className="px-3 py-2.5 font-semibold">School PCs</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Last heard</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {active.map((i, n) => {
                    const people = i.students + i.staff;
                    const rate = people ? Math.round((i.present_today / people) * 100) : 0;
                    return (
                      <motion.tr key={i.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: n * 0.04 }} className="hover:bg-subtle/60">
                        <td className="px-5 py-3">
                          <Link href={`/institutions?open=${i.id}`} className="flex items-center gap-3">
                            <InstitutionMark inst={markOf(i)} size={32} />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-heading">{i.name}</p>
                              <p className="text-xs text-muted">
                                {typeLabel(i.type)}
                                {i.city ? ` · ${i.city}` : ""}
                              </p>
                            </div>
                          </Link>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-body">{people || "—"}</td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-subtle">
                              <motion.div className={cn("h-full rounded-full", rate >= 90 ? "bg-emerald-500" : rate >= 70 ? "bg-amber-500" : "bg-rose-500")} initial={{ width: 0 }} animate={{ width: `${rate}%` }} transition={{ duration: 0.8 }} />
                            </div>
                            <span className="font-mono text-xs text-heading">{people ? `${i.present_today}` : "—"}</span>
                          </div>
                        </td>
                        <td className={cn("px-3 py-3 font-mono text-xs", i.sites_online < i.sites ? "text-rose-600 dark:text-rose-400" : "text-body")}>
                          {i.sites ? `${i.sites_online}/${i.sites}` : "none"}
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-[11px] text-muted">{ago(i.last_agent_seen, now.getTime())}</td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel className="lg:col-span-4">
          <PanelHeader title="Needs attention" sub={ov ? `${ov.attention.length} item${ov.attention.length === 1 ? "" : "s"}` : undefined} />
          <div className="space-y-2 p-4">
            {ov && ov.attention.length === 0 && <p className="px-1 py-6 text-center text-sm text-muted">Nothing needs attention.</p>}
            {ov?.attention.map((a) => (
              <Link key={a.site_id} href="/devices" className="flex items-start gap-3 rounded-xl bg-subtle/60 p-3 text-xs hover:bg-subtle">
                {a.health === "offline" ? <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />}
                <span className="min-w-0">
                  <span className="block font-semibold text-heading">
                    {a.institution}: {a.site}
                  </span>
                  <span className="text-muted">
                    <Pill tone={HEALTH[a.health].tone}>{HEALTH[a.health].label}</Pill> {a.health === "offline" && a.since ? `last heard ${ago(a.since, now.getTime())}` : a.detail ?? ""}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
