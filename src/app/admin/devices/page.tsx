"use client";

import { useEffect, useState } from "react";
import { Cpu, LifeBuoy, MapPin, ScanLine, Users, Wifi, WifiOff } from "lucide-react";
import { EmptyState, PageHeader, Panel, PanelHeader, Pill, StatCard } from "@/components/app/ui";
import { useAdmin } from "@/features/admin/AdminContext";
import { ago, api, type Site } from "@/features/school/api";
import { ScannerList } from "@/features/attendance/ScannerList";

const HEALTH: Record<Site["health"], { label: string; tone: "emerald" | "rose" | "amber" | "slate" | "sky" }> = {
  online: { label: "Sending scans", tone: "emerald" },
  offline: { label: "Not heard from", tone: "rose" },
  error: { label: "Can't read ZKTime", tone: "amber" },
  waiting_setup: { label: "Not set up yet", tone: "sky" },
  code_expired: { label: "Not set up yet", tone: "slate" },
};

/** The PC at the school that runs ZKTime and the DiamondAttendance agent. Read-only: Diamond Attendance adds and moves PCs. */
export default function DevicesPage() {
  const { now } = useAdmin();
  const [sites, setSites] = useState<Site[] | null>(null);
  useEffect(() => {
    const load = () => api<Site[]>("/school/sites").then(setSites).catch(() => undefined);
    void load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, []);

  const list = sites ?? [];
  const online = list.filter((s) => s.health === "online").length;

  return (
    <div>
      <PageHeader eyebrow="School PC" title="School PC" sub="The computer that runs ZKTime and sends your scans to Diamond Attendance. It starts by itself when the PC is switched on." />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard index={0} label="Sending scans" value={`${online}/${list.length}`} icon={online === list.length && list.length ? Wifi : WifiOff} tone={online === list.length && list.length ? "emerald" : "rose"} />
        <StatCard index={1} label="Scans today" value={list.reduce((a, s) => a + s.scans_today, 0)} icon={ScanLine} tone="sky" />
        <StatCard index={2} label="On the scanner" value={list.reduce((a, s) => a + (s.people_count ?? 0), 0)} icon={Users} tone="brand" sub="people registered in ZKTime" />
        <StatCard index={3} label="Last heard" value={list[0] ? ago(list[0].last_seen_at, now.getTime()) : "—"} icon={Cpu} tone="slate" />
      </div>

      <Panel className="mb-6">
        <PanelHeader title="Your school PCs" />
        {!sites ? (
          <EmptyState icon={Cpu} title="Loading…" />
        ) : list.length === 0 ? (
          <EmptyState icon={Cpu} title="No PC set up yet" body="Diamond Attendance sets this up with you." />
        ) : (
          <ul className="divide-y divide-line">
            {list.map((s) => (
              <li key={s.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
                <div>
                  <p className="font-semibold text-heading">{s.label}</p>
                  <p className="flex items-center gap-1 text-xs text-muted">
                    <MapPin className="h-3 w-3" /> {s.location || "—"}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-faint">
                    {s.enrolled_at ? `last heard ${ago(s.last_seen_at, now.getTime())} · ${s.scans_today} scans today${s.people_list_at ? ` · people list ${ago(s.people_list_at, now.getTime())}` : ""}` : "waiting to be set up"}
                  </p>
                  {s.last_error && <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">{s.last_error}</p>}
                </div>
                <Pill tone={HEALTH[s.health].tone}>{HEALTH[s.health].label}</Pill>
                {s.enrolled_at && (
                  <div className="w-full">
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">Fingerprint scanners</p>
                    <ScannerList
                      scanners={s.scanners}
                      now={now.getTime()}
                      rename={async (id, name) => {
                        await api(`/school/scanners/${id}`, { method: "PATCH", body: { name } });
                        setSites(await api<Site[]>("/school/sites"));
                      }}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel>
        <PanelHeader title="If the PC stops sending scans" right={<LifeBuoy className="h-4 w-4 text-faint" />} />
        <ul className="space-y-2 p-5 text-sm text-body">
          <li>1. Make sure the PC is switched on and connected to the internet.</li>
          <li>2. Make sure ZKTime is open and downloading from the scanner.</li>
          <li>3. Nothing is lost while it&apos;s off: the scanner and the PC keep the scans and send them when it&apos;s back.</li>
          <li>4. Still stuck? Contact Diamond Attendance with the PC&apos;s name above.</li>
        </ul>
      </Panel>
    </div>
  );
}
