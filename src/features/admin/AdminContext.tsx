"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BarChart3, ClipboardList, Eye, Fingerprint, LayoutGrid, Pencil, Settings as SettingsIcon, Upload, Users } from "lucide-react";
import { BiometricLoader } from "@/components/brand/Biometric";
import { AppShell, type NavItem } from "@/components/app/AppShell";
import { ToastProvider } from "@/components/app/ui";
import { InstitutionMark } from "@/features/auth/ui";
import type { Institution } from "@/features/auth/data";
import { useNow } from "@/features/session/session";
import { dateKey, fmtDate } from "@/lib/format";
import { api, toInstitution, type Me, type Overview } from "@/features/school/api";

type Ctx = {
  inst: Institution;
  me: Me;
  now: Date;
  todayKey: string;
  nouns: { student: string; students: string; staff: string; group: string; groups: string };
  /** Badge counts for the menu; pages call refresh() after a change. */
  summary: Overview | null;
  refresh: () => Promise<void>;
};

const AdminCtx = createContext<Ctx | null>(null);
export function useAdmin() {
  const c = useContext(AdminCtx);
  if (!c) throw new Error("useAdmin outside AdminLayout");
  return c;
}

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const now = useNow();
  const [me, setMe] = useState<Me | null>(null);
  const [summary, setSummary] = useState<Overview | null>(null);

  const refresh = useCallback(async () => {
    setSummary(await api<Overview>("/school/overview"));
  }, []);

  useEffect(() => {
    api<Me>("/auth/school/me")
      .then(setMe)
      .catch(() => router.replace("/login"));
  }, [router]);

  useEffect(() => {
    if (!me) return;
    refresh().catch(() => undefined);
    const t = setInterval(() => refresh().catch(() => undefined), 60_000);
    return () => clearInterval(t);
  }, [me, refresh]);

  if (!me || !now) return <BiometricLoader label="Opening your dashboard" />;

  const inst = toInstitution(me.institution);
  const school = inst.type === "school";
  const nouns = school
    ? { student: "student", students: "Students", staff: "Staff", group: "Class", groups: "Classes" }
    : { student: "employee", students: "Employees", staff: "Staff", group: "Department", groups: "Departments" };
  const absent = summary ? summary.counts.student.absent + summary.counts.staff.absent : 0;
  const pcProblems = summary ? summary.sites.filter((s) => s.health !== "online").length : 0;
  const nav: NavItem[] = [
    { href: "/admin", label: "Overview", icon: LayoutGrid },
    { href: "/admin/people", label: "People", icon: Users, badge: summary?.needs_details || undefined, badgeTone: "rose" },
    { href: "/admin/attendance", label: "Attendance", icon: ClipboardList, badge: absent || undefined, badgeTone: "rose" },
    { href: "/admin/import", label: "Import details", icon: Upload },
    { href: "/admin/devices", label: "School PC", icon: Fingerprint, badge: pcProblems || undefined, badgeTone: "rose" },
    { href: "/admin/settings", label: "Settings", icon: SettingsIcon },
  ];
  const name = me.user.name || me.user.email.split("@")[0];
  const todayKey = dateKey(now);

  const support = me.user.support ?? null;
  async function signOut() {
    await api("/auth/school/logout", { method: "POST", body: {} }).catch(() => undefined);
    if (support) {
      // back to the console this visit was opened from
      const u = new URL(window.location.href);
      u.hostname = `console.${u.hostname.replace(/^www\./, "")}`;
      window.location.href = `${u.origin}/institutions`;
    } else router.replace("/login");
  }

  return (
    <ToastProvider>
      <AdminCtx.Provider value={{ inst, me, now, todayKey, nouns, summary, refresh }}>
        <AppShell
          brand={{ mark: <InstitutionMark inst={inst} size={36} />, name: inst.name, sub: "Admin portal" }}
          brandColor={inst.brand.primary}
          nav={nav}
          user={{ name, role: support ? "DiamondAttendance support" : "Administrator", initials: name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() }}
          notifications={absent + pcProblems}
          onSignOut={() => void signOut()}
          topLeft={
            <div className="flex items-center gap-2 text-xs">
              <span className="hidden items-center gap-1.5 font-semibold text-heading sm:flex">
                <BarChart3 className="h-4 w-4 text-[color:var(--brand-fg)]" /> {inst.name}
              </span>
              <span className="hidden text-faint sm:inline">/</span>
              <span className="rounded-full bg-subtle px-2.5 py-1 font-mono text-[11px] font-medium text-body">{fmtDate(todayKey, { weekday: "long", day: "numeric", month: "long" })}</span>
            </div>
          }
          sidebarFoot={<SyncCard problems={pcProblems} total={summary?.sites.length ?? 0} />}
          footer={
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>© {now.getFullYear()} {inst.name}</span>
              <span className="font-mono">Powered by DiamondAttendance</span>
            </div>
          }
        >
          {support && (
            <div
              className={`mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border px-4 py-2.5 text-sm ${
                support.can_edit
                  ? "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200"
                  : "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
              }`}
            >
              {support.can_edit ? <Pencil className="h-4 w-4 shrink-0" /> : <Eye className="h-4 w-4 shrink-0" />}
              <span>
                <b>Support visit</b> as {me.user.email} ·{" "}
                {support.can_edit ? "changes are allowed and recorded under your name" : "view only, changes are switched off"} · ends{" "}
                {new Date(support.expires_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
              </span>
              <button
                type="button"
                onClick={() => void signOut()}
                className="ml-auto rounded-lg border border-current/30 px-3 py-1 text-xs font-semibold hover:bg-white/50 dark:hover:bg-white/10"
              >
                Exit
              </button>
            </div>
          )}
          {children}
        </AppShell>
      </AdminCtx.Provider>
    </ToastProvider>
  );
}

function SyncCard({ problems, total }: { problems: number; total: number }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-line bg-card-muted px-3 py-2.5">
      <div className="flex items-center gap-2.5">
        <span className="relative flex h-2.5 w-2.5">
          <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${problems || !total ? "bg-amber-400" : "bg-emerald-400"}`} />
          <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${problems || !total ? "bg-amber-500" : "bg-emerald-500"}`} />
        </span>
        <div>
          <p className="text-[12px] font-semibold text-heading">School PC</p>
          <p className="font-mono text-[10px] text-muted">{!total ? "Not set up yet" : problems ? "Needs attention" : "Sending scans"}</p>
        </div>
      </div>
    </div>
  );
}
