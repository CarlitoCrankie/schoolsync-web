"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Cpu, MapPin, Search, Wifi, WifiOff } from "lucide-react";
import { EmptyState, PageHeader, Panel, Pill, Segmented, StatCard, fieldClass } from "@/components/app/ui";
import { useConsole } from "@/features/console/ConsoleContext";
import { HEALTH, ago } from "@/features/console/api";
import { cn } from "@/lib/utils";

/** Every school PC (DiamondAttendance agent + ZKTime) across the network, from the API. */
export default function ConsoleDevices() {
  const { sites, institutions, now } = useConsole();
  const [filter, setFilter] = useState<"all" | "problems">("all");
  const [instId, setInstId] = useState("all");
  const [q, setQ] = useState("");

  const all = (sites ?? []).filter((s) => s.institution_status === "active");
  const problems = all.filter((s) => s.health !== "online");
  const shown = all.filter(
    (s) => (filter === "all" || s.health !== "online") && (instId === "all" || s.institution_id === instId) && `${s.label} ${s.location ?? ""} ${s.institution} ${s.host ?? ""}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div>
      <PageHeader eyebrow="Infrastructure" title="School PCs" sub="Each PC runs ZKTime and the DiamondAttendance agent, which sends its scans up. Disabled institutions are left out." />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard index={0} label="School PCs" value={all.length} icon={Cpu} tone="brand" />
        <StatCard index={1} label="Online" value={all.filter((s) => s.health === "online").length} icon={Wifi} tone="emerald" />
        <StatCard index={2} label="Need attention" value={problems.length} icon={WifiOff} tone={problems.length ? "rose" : "slate"} valueClass={problems.length ? "text-rose-600 dark:text-rose-400" : undefined} />
        <StatCard index={3} label="Scans today" value={all.reduce((a, s) => a + s.scans_today, 0).toLocaleString()} icon={Cpu} tone="sky" />
      </div>

      <Panel>
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, place, computer…" className={cn(fieldClass, "py-2 pl-9")} />
          </div>
          <select value={instId} onChange={(e) => setInstId(e.target.value)} className={cn(fieldClass, "w-auto py-2")}>
            <option value="all">All institutions</option>
            {(institutions ?? [])
              .filter((i) => i.status === "active")
              .map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
          </select>
          <Segmented
            layoutId="pc-filter"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All" },
              { value: "problems", label: `Need attention${problems.length ? ` (${problems.length})` : ""}` },
            ]}
          />
        </div>
        {!sites ? (
          <EmptyState icon={Cpu} title="Loading…" />
        ) : shown.length === 0 ? (
          <EmptyState icon={Cpu} title={all.length ? "No PCs match" : "No school PCs yet"} body={all.length ? "Try clearing a filter." : "Add one from an institution's Manage window."} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-muted">
                  <th className="px-5 py-2.5 font-semibold">PC</th>
                  <th className="px-3 py-2.5 font-semibold">Institution</th>
                  <th className="px-3 py-2.5 font-semibold">Agent</th>
                  <th className="px-3 py-2.5 font-semibold">People list</th>
                  <th className="px-3 py-2.5 font-semibold">Scans today</th>
                  <th className="px-3 py-2.5 font-semibold">Last heard</th>
                  <th className="px-5 py-2.5 text-right font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((s, i) => {
                  const h = HEALTH[s.health];
                  return (
                    <motion.tr key={s.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }} className={cn("hover:bg-subtle/60", s.health === "offline" && "bg-rose-50/50 dark:bg-rose-500/5")}>
                      <td className="px-5 py-3">
                        <p className="font-semibold text-heading">{s.label}</p>
                        <p className="flex items-center gap-1 text-xs text-muted">
                          <MapPin className="h-3 w-3" /> {s.location || "Location not set"}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <Link href={`/institutions?open=${s.institution_id}`} className="text-body hover:underline">
                          {s.institution}
                        </Link>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-muted">
                        {s.agent_version ? `v${s.agent_version}` : "—"}
                        {s.host ? <span className="block text-[10.5px] text-faint">{s.host}</span> : null}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-body">{s.people_list_at ? `${s.people_count} · ${ago(s.people_list_at, now.getTime())}` : "—"}</td>
                      <td className="px-3 py-3 font-mono text-xs text-heading">{s.scans_today}</td>
                      <td className={cn("px-3 py-3 font-mono text-xs", s.health === "offline" ? "font-semibold text-rose-600 dark:text-rose-400" : "text-body")}>{s.enrolled_at ? ago(s.last_seen_at, now.getTime()) : "not set up"}</td>
                      <td className="px-5 py-3 text-right">
                        <Pill tone={h.tone}>
                          <span className={cn("h-1.5 w-1.5 rounded-full", s.health === "online" ? "animate-pulse bg-emerald-500" : "bg-current opacity-60")} />
                          {h.label}
                        </Pill>
                        {s.last_error && <p className="mt-1 max-w-[220px] truncate text-[10.5px] text-amber-700 dark:text-amber-300" title={s.last_error}>{s.last_error}</p>}
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
