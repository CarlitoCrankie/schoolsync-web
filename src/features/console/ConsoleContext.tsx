"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, Building2, Fingerprint, LayoutGrid, Settings, ShieldCheck, UsersRound } from "lucide-react";
import { BiometricLoader } from "@/components/brand/Biometric";
import { AppShell, type NavItem } from "@/components/app/AppShell";
import { ToastProvider } from "@/components/app/ui";
import { useNow } from "@/features/session/session";
import { dateKey, fmtDate } from "@/lib/format";
import { api, type ApiInstitution, type ApiSite, type Owner } from "./api";

export const OWNER_BRAND = "#1642a8";

type Ctx = {
  owner: Owner;
  now: Date;
  todayKey: string;
  /** Institutions and sites from the API, refreshed every minute and after every change. */
  institutions: ApiInstitution[] | null;
  sites: ApiSite[] | null;
  reload: () => Promise<void>;
};

const ConsoleCtx = createContext<Ctx | null>(null);
export function useConsole() {
  const c = useContext(ConsoleCtx);
  if (!c) throw new Error("useConsole outside ConsoleLayout");
  return c;
}

export function DiamondMark({ size = 36 }: { size?: number }) {
  return (
    <span className="flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-navy to-brand-blue text-white shadow-sm" style={{ width: size, height: size }}>
      <Fingerprint style={{ width: size * 0.55, height: size * 0.55 }} />
    </span>
  );
}

export function ConsoleLayout({ children }: { children: React.ReactNode }) {
  // Paths are relative to the console subdomain: "/login" is /console/login.
  const router = useRouter();
  const now = useNow();
  const [owner, setOwner] = useState<Owner | null>(null);
  const [institutions, setInstitutions] = useState<ApiInstitution[] | null>(null);
  const [sites, setSites] = useState<ApiSite[] | null>(null);

  const reload = useCallback(async () => {
    const [i, s] = await Promise.all([api<ApiInstitution[]>("/platform/institutions"), api<ApiSite[]>("/platform/sites")]);
    setInstitutions(i);
    setSites(s);
  }, []);

  useEffect(() => {
    api<{ owner: Owner }>("/auth/me")
      .then((r) => setOwner(r.owner))
      .catch(() => router.replace("/login"));
  }, [router]);

  useEffect(() => {
    if (!owner) return;
    reload().catch(() => undefined);
    const t = setInterval(() => reload().catch(() => undefined), 60_000);
    return () => clearInterval(t);
  }, [owner, reload]);

  if (!owner || !now) return <BiometricLoader label="Opening the console" />;

  const needAttention = (sites ?? []).filter((s) => s.institution_status === "active" && s.health !== "online").length;
  const nav: NavItem[] = [
    { href: "/", label: "Overview", icon: LayoutGrid },
    { href: "/institutions", label: "Institutions", icon: Building2, badge: institutions?.length || undefined },
    { href: "/devices", label: "School PCs", icon: Fingerprint, badge: needAttention || undefined, badgeTone: "rose" },
    { href: "/live", label: "Live sync", icon: Activity },
    { href: "/settings", label: "Website contacts", icon: Settings },
    { href: "/team", label: "Console users", icon: UsersRound },
  ];
  const name = owner.name || owner.email.split("@")[0];
  const todayKey = dateKey(now);

  async function signOut() {
    await api("/auth/logout", { method: "POST", body: {} }).catch(() => undefined);
    router.replace("/login");
  }

  return (
    <ToastProvider>
      <ConsoleCtx.Provider value={{ owner, now, todayKey, institutions, sites, reload }}>
        <AppShell
          brand={{ mark: <DiamondMark />, name: "Diamond Attendance", sub: "Owner console" }}
          brandColor={OWNER_BRAND}
          nav={nav}
          user={{ name: name.charAt(0).toUpperCase() + name.slice(1), role: "Platform owner", initials: name.slice(0, 2).toUpperCase() }}
          notifications={needAttention}
          poweredBy={false}
          onSignOut={() => void signOut()}
          topLeft={
            <div className="flex items-center gap-2 text-xs">
              <span className="hidden items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-700 sm:flex dark:bg-amber-500/15 dark:text-amber-300">
                <ShieldCheck className="h-3.5 w-3.5" /> Internal: DiamondAttendance staff only
              </span>
              <span className="rounded-full bg-subtle px-2.5 py-1 font-mono text-[11px] font-medium text-body">{fmtDate(todayKey, { weekday: "long", day: "numeric", month: "long" })}</span>
            </div>
          }
          footer={
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>© {now.getFullYear()} Diamond Attendance</span>
              <span className="font-mono">{owner.email}</span>
            </div>
          }
        >
          {children}
        </AppShell>
      </ConsoleCtx.Provider>
    </ToastProvider>
  );
}
