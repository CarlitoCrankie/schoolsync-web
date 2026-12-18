"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, CalendarOff, ChevronLeft, ChevronRight, ChevronsUpDown, ClipboardList, Fingerprint, Phone, Search } from "lucide-react";
import { DayPills, EmptyState, PageHeader, Panel, Segmented, fieldClass } from "@/components/app/ui";
import { useAdmin } from "@/features/admin/AdminContext";
import { api, clock, fullName, type Day, type DayRow } from "@/features/school/api";
import { FILTERS, matches, type PillStatus } from "@/features/attendance/status";
import { PersonScans } from "@/features/attendance/PersonScans";
import { fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const shift = (key: string, days: number) => {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

type SortKey = "name" | "group" | "in" | "out" | "scans" | "status";
type Sort = { key: SortKey; dir: "asc" | "desc" };
/** Status order when sorting by it: the ones that need attention first. */
const STATUS_RANK: Record<string, number> = { absent: 0, late: 1, left_early: 2, present: 3, no_school: 4 };
const SCAN_FILTERS = [
  { value: "any", label: "Any number of scans" },
  { value: "0", label: "No scans" },
  { value: "1", label: "1 scan" },
  { value: "2+", label: "2 or more scans" },
  { value: "3+", label: "3 or more scans" },
  { value: "5+", label: "5 or more scans" },
] as const;
type ScanFilter = (typeof SCAN_FILTERS)[number]["value"];
const scansMatch = (n: number, f: ScanFilter) => (f === "any" ? true : f.endsWith("+") ? n >= Number(f.slice(0, -1)) : n === Number(f));

/** Sort value for a column; null (no time yet, no class) always goes last, whichever way the column is sorted. */
function sortValue(r: DayRow, key: SortKey): string | number | null {
  switch (key) {
    case "name": return `${r.last_name} ${r.first_name}`.toLowerCase();
    case "group": return (r.person_type === "student" ? r.grade_class : r.title)?.toLowerCase() || null;
    case "in": return r.first_in ? Date.parse(r.first_in) : null;
    case "out": return r.last_out ? Date.parse(r.last_out) : null;
    case "scans": return r.scans;
    case "status": return (STATUS_RANK[r.status] ?? 9) * 1000 + (r.minutes_late ?? 0) * -1;
  }
}
function sortRows(rows: DayRow[], { key, dir }: Sort) {
  const m = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = sortValue(a, key), y = sortValue(b, key);
    if (x === null && y === null) return 0;
    if (x === null) return 1;
    if (y === null) return -1;
    const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "en", { numeric: true });
    return c * m || sortValue(a, "name")!.toString().localeCompare(sortValue(b, "name")!.toString());
  });
}

/** A column header that sorts the table: first click A→Z / earliest / fewest, second click the other way. */
function SortHeader({ label, k, sort, setSort, className, title }: { label: string; k: SortKey; sort: Sort; setSort: (s: Sort) => void; className?: string; title?: string }) {
  const active = sort.key === k;
  const Icon = !active ? ChevronsUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th className={cn("py-2.5 font-semibold", className)} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        title={title ?? `Sort by ${label.toLowerCase()}`}
        onClick={() => setSort({ key: k, dir: active && sort.dir === "asc" ? "desc" : "asc" })}
        className={cn("inline-flex items-center gap-1 uppercase tracking-wide hover:text-heading", active && "text-heading")}
      >
        {label}
        <Icon className={cn("h-3 w-3", !active && "opacity-40")} />
      </button>
    </th>
  );
}

export default function AttendancePage() {
  const { nouns, todayKey } = useAdmin();
  const [date, setDate] = useState(todayKey);
  const [day, setDay] = useState<Day | null>(null);
  const [err, setErr] = useState("");
  const [type, setType] = useState<"student" | "staff">("student");
  const [status, setStatus] = useState<"all" | PillStatus>("all");
  const [group, setGroup] = useState("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>({ key: "name", dir: "asc" });
  const [scanF, setScanF] = useState<ScanFilter>("any");

  useEffect(() => {
    let stop = false;
    const load = () =>
      api<Day>(`/school/attendance?date=${date}`)
        .then((d) => {
          if (!stop) {
            setDay(d);
            setErr("");
          }
        })
        .catch((e) => !stop && setErr(e.message));
    void load();
    const t = date === todayKey ? setInterval(load, 30_000) : undefined;
    return () => {
      stop = true;
      if (t) clearInterval(t);
    };
  }, [date, todayKey]);

  const rows = useMemo(() => (day?.rows ?? []).filter((r) => r.person_type === type), [day, type]);
  const groups = useMemo(() => [...new Set(rows.map((r) => r.grade_class).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "en", { numeric: true })), [rows]);
  const shown = sortRows(
    rows.filter(
      (r) =>
        matches(r, status) &&
        (group === "all" || r.grade_class === group) &&
        scansMatch(r.scans, scanF) &&
        `${fullName(r)} ${r.unique_code} ${r.badge ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()),
    ),
    sort,
  );
  const c = day?.counts[type];
  const inGroup = rows.filter((r) => group === "all" || r.grade_class === group);
  const isToday = date === (day?.today ?? todayKey);

  return (
    <div>
      <PageHeader
        eyebrow="Attendance"
        title="Register"
        sub="Who came in, when, and who is missing. Early is before the start time; left late is well after closing; no check-out means they never scanned out."
        actions={
          <div className="flex items-center gap-2">
            <button className="rounded-xl border border-line p-2 text-body hover:bg-subtle" onClick={() => setDate((d) => shift(d, -1))} aria-label="Previous day">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input type="date" className={cn(fieldClass, "w-auto py-2")} value={date} max={day?.today ?? todayKey} onChange={(e) => e.target.value && setDate(e.target.value)} />
            <button className="rounded-xl border border-line p-2 text-body hover:bg-subtle disabled:opacity-40" disabled={isToday} onClick={() => setDate((d) => shift(d, 1))} aria-label="Next day">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        }
      />
      {err && <p className="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{err}</p>}

      {c && (
        <div className="mb-5 flex flex-wrap gap-2">
          {([["all", `Everyone · ${inGroup.length}`] as const, ...FILTERS.map((f) => [f.value, `${f.label} · ${inGroup.filter((r) => matches(r, f.value)).length}`] as const)]).map(([v, l]) => (
            <button key={v} onClick={() => setStatus(v)} className={cn("rounded-full border px-3 py-1 text-xs font-semibold transition-colors", status === v ? "border-[color:var(--brand-fg)] bg-[color:var(--brand-fg)]/10 text-heading" : "border-line text-muted hover:bg-subtle")}>
              {l}
            </button>
          ))}
        </div>
      )}

      <Panel>
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
          <p className="mr-auto font-display text-[15px] font-bold text-heading">{fmtDate(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, ID, badge…" className={cn(fieldClass, "py-2 pl-9")} />
          </div>
          {groups.length > 0 && (
            <select value={group} onChange={(e) => setGroup(e.target.value)} className={cn(fieldClass, "w-auto py-2")}>
              <option value="all">All {nouns.groups.toLowerCase()}</option>
              {groups.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          )}
          <select value={scanF} onChange={(e) => setScanF(e.target.value as ScanFilter)} className={cn(fieldClass, "w-auto py-2")} aria-label="Number of scans">
            {SCAN_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
          <Segmented
            layoutId="att-type"
            value={type}
            onChange={(v) => {
              setType(v);
              setGroup("all");
            }}
            options={[
              { value: "student", label: nouns.students },
              { value: "staff", label: nouns.staff },
            ]}
          />
        </div>
        {!day ? (
          <EmptyState icon={ClipboardList} title="Loading…" />
        ) : !day.school_day[type] ? (
          <EmptyState icon={CalendarOff} title={day.closure ? `Closed${day.closure.note ? `: ${day.closure.note}` : ""}` : "Not a school day"} body="No one is marked absent on days the school is closed." />
        ) : shown.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No one matches" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-muted">
                  <SortHeader label="Name" k="name" sort={sort} setSort={setSort} className="px-5" />
                  <SortHeader label={type === "student" ? nouns.group : "Role"} k="group" sort={sort} setSort={setSort} className="px-3" />
                  <SortHeader label="In" k="in" sort={sort} setSort={setSort} className="px-3" title="Sort by arrival time" />
                  <SortHeader label="Out" k="out" sort={sort} setSort={setSort} className="px-3" title="Sort by departure time" />
                  <SortHeader label="Scans" k="scans" sort={sort} setSort={setSort} className="px-3" title="Sort by number of scans. Click a name for every scan." />
                  <SortHeader label="Status" k="status" sort={sort} setSort={setSort} className="px-3" title="Sort by status: absent, late, left early, then present" />
                  <th className="px-5 py-2.5 text-right font-semibold"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => setOpen(r.id)}
                    title="Click to see every scan"
                    className={cn("cursor-pointer hover:bg-subtle/60", r.status === "absent" && "bg-rose-50/40 dark:bg-rose-500/5")}
                  >
                    <td className="px-5 py-2.5">
                      <p className="font-medium text-heading underline-offset-2 hover:underline">{fullName(r)}</p>
                      <p className="font-mono text-[11px] text-muted">{r.unique_code}</p>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-body">{(type === "student" ? r.grade_class : r.title) ?? "—"}</td>
                    <td className="px-3 py-2.5 font-mono text-xs text-heading">{clock(r.first_in)}</td>
                    <td className="px-3 py-2.5 font-mono text-xs text-body">{clock(r.last_out)}</td>
                    <td className="px-3 py-2.5">
                      {r.scans > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-subtle px-2 py-0.5 font-mono text-[11px] font-semibold text-body">
                          <Fingerprint className="h-3 w-3 text-faint" /> {r.scans}
                        </span>
                      ) : (
                        <span className="text-xs text-faint">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <DayPills r={r} />
                    </td>
                    <td className="px-5 py-2.5 text-right">
                      {r.status === "absent" && r.parent_phone && (
                        <a onClick={(e) => e.stopPropagation()} href={`tel:${r.parent_phone.replace(/\s/g, "")}`} title={`Call ${r.parent_phone}`} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-card text-rose-600 transition-colors hover:bg-rose-600 hover:text-white">
                          <Phone className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <PersonScans personId={open} date={date} onClose={() => setOpen(null)} />
    </div>
  );
}
