"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Activity, AlertTriangle, Cpu, LogIn, LogOut, RefreshCw, UserPlus, Users } from "lucide-react";
import { EmptyState, PageHeader, Panel, PanelHeader, Pill, StatCard, fieldClass } from "@/components/app/ui";
import { cn } from "@/lib/utils";
import { useConsole } from "@/features/console/ConsoleContext";
import { API_URL, api } from "@/features/console/api";

/** Live sync: what the real API has received from a school's PC, refreshed every few seconds. */
const POLL_MS = 5000;
const S_INST = "da_console_inst";

type Site = {
  id: string; label: string; enrolled_at: string | null; last_seen_at: string | null; agent_version: string | null; host: string | null;
  source_ok: boolean | null; last_error: string | null; pending_scans: number | null; clock_skew_seconds: number | null;
  last_scan_time: string | null; people_list_at: string | null; people_count: number | null;
};
type Scan = {
  id: string; badge: string; scanned_at: string; received_at: string; direction: "check_in" | "check_out" | "duplicate" | null;
  raw_type: string | null; processed_at: string | null; last_error: string | null; first_name: string | null; last_name: string | null;
};
type NewPerson = { id: string; first_name: string; last_name: string; source: string; status: string; created_at: string; badge: string | null };
type ActivityData = {
  institution: { id: string; name: string; timezone: string };
  server_time: string;
  sites: Site[];
  people: { active: number; from_scanner: number; removed: number };
  today: { scans: number; arrived: number; left: number; unknown_badge: number };
  recent_scans: Scan[];
  recent_people: NewPerson[];
  messages_today: { channel: string; status: string; n: number }[];
};

const read = (k: string) => {
  try { return sessionStorage.getItem(k); } catch { return null; }
};
const write = (k: string, v: string | null) => {
  try { if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch { /* private mode */ }
};

function ago(iso: string | null, now: number): string {
  if (!iso) return "never";
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export default function LiveSync() {
  const { institutions } = useConsole();
  const [instId, setInstId] = useState<string>("");
  const [data, setData] = useState<ActivityData | null>(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const insts = institutions?.filter((i) => i.status === "active") ?? null;
  const loading = !institutions;

  useEffect(() => {
    document.title = "Live sync — Diamond Attendance console";
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // pick the remembered institution, else the first with a PC
  useEffect(() => {
    if (!insts || instId) return;
    const saved = read(S_INST);
    setInstId(insts.find((i) => i.id === saved)?.id ?? insts.find((i) => i.sites > 0)?.id ?? insts[0]?.id ?? "");
  }, [insts, instId]);

  // live activity
  useEffect(() => {
    if (!instId) return;
    write(S_INST, instId);
    seen.current = null;
    let stop = false;
    const tick = async () => {
      try {
        const d = await api<ActivityData>(`/platform/institutions/${instId}/activity?limit=50`);
        if (stop) return;
        const ids = d.recent_scans.map((s) => `s${s.id}`).concat(d.recent_people.map((p) => `p${p.id}`));
        if (seen.current) setFresh(new Set(ids.filter((i) => !seen.current!.has(i))));
        seen.current = new Set(ids);
        setData(d);
        setError("");
      } catch (e) {
        if (!stop) setError(`${(e as Error).message} Retrying…`);
      }
    };
    tick();
    const t = setInterval(tick, POLL_MS);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [instId]);

  const site = data?.sites[0];
  const online = site?.last_seen_at ? now - new Date(site.last_seen_at).getTime() < 3 * 60_000 : false;

  return (
    <div>
      <PageHeader
        eyebrow="Real data"
        title="Live sync"
        sub={`Refreshes every ${POLL_MS / 1000} seconds from ${API_URL.replace(/^https?:\/\//, "")}.`}
        actions={
          <div className="flex items-center gap-2">
            <select value={instId} onChange={(e) => setInstId(e.target.value)} className={cn(fieldClass, "w-auto py-2")} disabled={!insts}>
              {(insts ?? []).map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                  {i.sites ? "" : " (no PC connected)"}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {error && (
        <p className="mb-4 flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
          <AlertTriangle className="h-3.5 w-3.5" /> {error}
        </p>
      )}
      {!data ? (
        <Panel>
          <EmptyState icon={RefreshCw} title={loading || instId ? "Loading…" : "No institutions yet"} body={insts?.length === 0 ? "Create one with the API first." : undefined} />
        </Panel>
      ) : (
        <>
          {/* the school PC */}
          <Panel className="mb-6">
            <PanelHeader title="School PC" sub="The DiamondAttendance agent that reads ZKTime and sends scans up." />
            {data.sites.length === 0 ? (
              <EmptyState icon={Cpu} title="No PC connected yet" body="Create a site code and run Setup.cmd on the school's PC." />
            ) : (
              <div className="grid gap-3 p-4 md:grid-cols-2">
                {data.sites.map((s) => {
                  const on = s.last_seen_at ? now - new Date(s.last_seen_at).getTime() < 3 * 60_000 : false;
                  const skew = s.clock_skew_seconds != null && Math.abs(s.clock_skew_seconds) > 120;
                  return (
                    <div key={s.id} className="rounded-xl border border-line bg-card-muted p-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-heading">{s.label}</p>
                        <Pill tone={on ? "emerald" : s.last_seen_at ? "rose" : "slate"}>
                          <span className={cn("h-1.5 w-1.5 rounded-full", on ? "animate-pulse bg-emerald-500" : s.last_seen_at ? "bg-rose-500" : "bg-faint")} />
                          {on ? "Online" : s.last_seen_at ? "Offline" : "Waiting for first contact"}
                        </Pill>
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-[11.5px]">
                        <dt className="text-muted">Last heard from</dt>
                        <dd className="text-heading">{ago(s.last_seen_at, now)}</dd>
                        <dt className="text-muted">Agent</dt>
                        <dd className="text-heading">{s.agent_version ? `v${s.agent_version}` : "-"} {s.host ? `on ${s.host}` : ""}</dd>
                        <dt className="text-muted">ZKTime database</dt>
                        <dd className={s.source_ok === false ? "text-rose-600 dark:text-rose-400" : "text-heading"}>{s.source_ok == null ? "-" : s.source_ok ? "OK" : "Can't read"}</dd>
                        <dt className="text-muted">People list</dt>
                        <dd className="text-heading">{s.people_list_at ? `${s.people_count} people, ${ago(s.people_list_at, now)}` : "not sent yet"}</dd>
                        <dt className="text-muted">Waiting to send</dt>
                        <dd className={s.pending_scans ? "text-amber-600 dark:text-amber-400" : "text-heading"}>{s.pending_scans ?? 0} scan(s)</dd>
                        <dt className="text-muted">PC clock</dt>
                        <dd className={skew ? "text-amber-600 dark:text-amber-400" : "text-heading"}>
                          {s.clock_skew_seconds == null ? "-" : Math.abs(s.clock_skew_seconds) < 5 ? "correct" : `${Math.round(s.clock_skew_seconds)}s off`}
                        </dd>
                      </dl>
                      {s.last_error && <p className="mt-3 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{s.last_error}</p>}
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>

          <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard index={0} label="People" value={data.people.active} icon={Users} tone="brand" sub={`${data.people.from_scanner} came from ZKTime`} />
            <StatCard index={1} label="Arrived today" value={data.today.arrived} icon={LogIn} tone="emerald" />
            <StatCard index={2} label="Left today" value={data.today.left} icon={LogOut} tone="sky" />
            <StatCard
              index={3}
              label="Scans today"
              value={data.today.scans}
              icon={Activity}
              tone={online ? "emerald" : "slate"}
              sub={data.today.unknown_badge ? `${data.today.unknown_badge} from an unknown badge` : site ? `last ${ago(data.recent_scans[0]?.received_at ?? null, now)}` : undefined}
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
            <Panel>
              <PanelHeader title="Latest scans" sub="Newest first, as received by the API." />
              {data.recent_scans.length === 0 ? (
                <EmptyState icon={Activity} title="No scans yet" body="Scans appear here within seconds of ZKTime saving them." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-wide text-muted">
                        <th className="px-5 py-2.5 font-semibold">Scanned</th>
                        <th className="px-3 py-2.5 font-semibold">Person</th>
                        <th className="px-3 py-2.5 font-semibold">Badge</th>
                        <th className="px-3 py-2.5 font-semibold">Event</th>
                        <th className="px-5 py-2.5 text-right font-semibold">Reached the API</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      <AnimatePresence initial={false}>
                        {data.recent_scans.map((s) => {
                          const lag = Math.round((new Date(s.received_at).getTime() - new Date(s.scanned_at).getTime()) / 1000);
                          return (
                            <motion.tr
                              key={s.id}
                              layout
                              initial={{ opacity: 0, backgroundColor: "rgba(16,185,129,0.18)" }}
                              animate={{ opacity: 1, backgroundColor: fresh.has(`s${s.id}`) ? "rgba(16,185,129,0.10)" : "rgba(0,0,0,0)" }}
                              transition={{ duration: 1.2 }}
                            >
                              <td className="px-5 py-2.5 font-mono text-xs text-heading">{time(s.scanned_at)}</td>
                              <td className="px-3 py-2.5 text-heading">{s.first_name ? `${s.first_name} ${s.last_name}` : <span className="text-muted">Unknown badge</span>}</td>
                              <td className="px-3 py-2.5 font-mono text-xs text-muted">{s.badge}</td>
                              <td className="px-3 py-2.5">
                                {s.direction === "check_in" ? (
                                  <Pill tone="emerald">Arrived</Pill>
                                ) : s.direction === "check_out" ? (
                                  <Pill tone="sky">Left</Pill>
                                ) : s.direction === "duplicate" ? (
                                  <Pill tone="slate">Repeat scan</Pill>
                                ) : s.last_error ? (
                                  <Pill tone="amber">{s.last_error.replace(/_/g, " ")}</Pill>
                                ) : (
                                  <Pill tone="slate">Processing</Pill>
                                )}
                              </td>
                              <td className="px-5 py-2.5 text-right font-mono text-[11px] text-muted">
                                {ago(s.received_at, now)}
                                {lag >= 0 && lag < 3600 ? ` · ${lag}s after scan` : ""}
                              </td>
                            </motion.tr>
                          );
                        })}
                      </AnimatePresence>
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            <div className="space-y-6">
              <Panel>
                <PanelHeader title="Newest people" sub="Added from ZKTime appear here as 'From scanner'." />
                {data.recent_people.length === 0 ? (
                  <EmptyState icon={UserPlus} title="No people yet" body="Register people in ZKTime; they arrive within a minute or two." />
                ) : (
                  <ul className="divide-y divide-line">
                    {data.recent_people.map((p) => (
                      <li key={p.id} className={cn("flex items-center justify-between gap-3 px-5 py-2.5 transition-colors", fresh.has(`p${p.id}`) && "bg-emerald-50/70 dark:bg-emerald-500/10")}>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-heading">
                            {p.first_name} {p.last_name}
                          </p>
                          <p className="font-mono text-[11px] text-muted">
                            badge {p.badge ?? "-"} · {ago(p.created_at, now)}
                          </p>
                        </div>
                        <Pill tone={p.status === "removed" ? "rose" : p.source === "scanner" ? "amber" : "slate"}>
                          {p.status === "removed" ? "Removed" : p.source === "scanner" ? "From scanner" : p.source === "import" ? "Imported" : "Added here"}
                        </Pill>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>

              <Panel>
                <PanelHeader title="Parent messages today" />
                <div className="p-5 text-sm">
                  {data.messages_today.length === 0 ? (
                    <p className="text-muted">None yet. Messages are only created for people with a parent contact.</p>
                  ) : (
                    <ul className="space-y-1 font-mono text-xs">
                      {data.messages_today.map((m) => (
                        <li key={`${m.channel}-${m.status}`} className="flex justify-between">
                          <span className="text-body">
                            {m.channel.toUpperCase()} {m.status}
                          </span>
                          <span className="text-heading">{m.n}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-3 text-[11px] text-muted">While the server runs in test mode (NOTIFY_MODE=log), &ldquo;sent&rdquo; means recorded, not delivered to a phone.</p>
                </div>
              </Panel>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
