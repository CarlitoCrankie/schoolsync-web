"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Home, Phone, Plus, UserRound, UserRoundPlus, X } from "lucide-react";
import { BiometricLoader } from "@/components/brand/Biometric";
import { PortalShell, type PortalTab } from "@/components/app/PortalShell";
import { Modal, ToastProvider } from "@/components/app/ui";
import { inputClass, PrimaryButton, Banner } from "@/features/auth/ui";
import type { Institution } from "@/features/auth/data";
import type { Rules } from "@/features/demo/data";
import type { DayRecord } from "@/features/attendance/status";
import { ApiError, api, toInstitution, type PublicInstitution } from "@/features/school/api";
import { useNow } from "@/features/session/session";
import { cn } from "@/lib/utils";
import { ShieldX } from "lucide-react";

/** The person a portal is about: the parent's child, or the staff member themself. */
export type PortalPerson = {
  id: string;
  type: "student" | "staff";
  name: string;
  initials: string;
  code: string;
  group: string;
  title?: string;
  enrolled: boolean;
  guardian: { name: string; phone: string | null; email: string | null; relation: string } | null;
};

type Record_ = {
  institution: PublicInstitution & { phone: string | null; email: string | null };
  person: { id: string; type: "student" | "staff"; first_name: string; last_name: string; code: string; group: string | null; title: string | null; enrolled: boolean; guardian: PortalPerson["guardian"] };
  rules: (Rules & { working_days: number[] }) | null;
  today: string;
  last_school_day: string;
  is_working_day: boolean;
  history: Omit<DayRecord, "personId">[];
};
export type Child = { id: string; first_name: string; last_name: string; unique_code: string; grade_class: string | null; school: string; school_code: string } & PublicInstitution;

type Ctx = {
  inst: Institution;
  person: PortalPerson;
  rules: Rules;
  now: Date;
  todayKey: string;
  /** Today if it's a school day, otherwise the most recent school day. */
  dayKey: string;
  isWorkingDay: boolean;
  /** Newest first: today, yesterday, … 12 weeks back. */
  history: DayRecord[];
  record: (date: string) => DayRecord;
  /** Parents: every child signed in on this device. */
  children: Child[];
};

const PortalCtx = createContext<Ctx | null>(null);
export function usePortal() {
  const c = useContext(PortalCtx);
  if (!c) throw new Error("usePortal outside PortalLayout");
  return c;
}

const ACTIVE = "da:child";
const readActive = () => {
  try {
    return localStorage.getItem(ACTIVE);
  } catch {
    return null;
  }
};
const writeActive = (id: string) => {
  try {
    localStorage.setItem(ACTIVE, id);
  } catch {}
};

export function PortalLayout({ role, children: page }: { role: "parent" | "staff"; children: React.ReactNode }) {
  const router = useRouter();
  const now = useNow();
  const [kids, setKids] = useState<Child[] | null>(role === "staff" ? [] : null);
  const [active, setActive] = useState<string | null>(null);
  const [rec, setRec] = useState<Record_ | null>(null);
  const [adding, setAdding] = useState(false);

  const loadKids = useCallback(async () => {
    const r = await api<{ children: Child[] }>("/auth/parent/me");
    setKids(r.children);
    setActive((cur) => {
      const want = cur ?? readActive();
      return r.children.find((c) => c.id === want)?.id ?? r.children[0]?.id ?? null;
    });
  }, []);

  useEffect(() => {
    if (role === "parent") loadKids().catch(() => router.replace("/login"));
  }, [role, loadKids, router]);

  useEffect(() => {
    const path = role === "staff" ? "/staff/record" : active ? `/parent/children/${active}` : null;
    if (!path) return;
    let stop = false;
    const load = () =>
      api<Record_>(path)
        .then((r) => !stop && setRec(r))
        .catch((e: ApiError) => {
          if (e.status === 401) router.replace("/login");
        });
    void load();
    if (active) writeActive(active);
    const t = setInterval(load, 60_000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [role, active, router]);

  if (!now || !rec || (role === "parent" && !kids)) {
    return <BiometricLoader label={role === "parent" ? "Checking today’s attendance" : "Loading your record"} />;
  }

  const inst = toInstitution(rec.institution);
  const p = rec.person;
  const name = `${p.first_name} ${p.last_name}`.trim();
  const person: PortalPerson = {
    id: p.id, type: p.type, name, code: p.code, group: p.group ?? p.title ?? "", title: p.title ?? undefined, enrolled: p.enrolled, guardian: p.guardian,
    initials: name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase(),
  };
  const rules: Rules = rec.rules ?? { start: "07:30", late: "08:00", end: "14:30", earlyExit: "14:00" };
  const all: DayRecord[] = rec.history.map((h) => ({ ...h, personId: p.id }));
  const record = (date: string): DayRecord => all.find((h) => h.date === date) ?? { personId: p.id, date, status: "no_school", minutesLate: 0 };
  // Today only counts as absent in totals and history once the late time has passed; before that they may still come.
  const lateAt = Number(rules.late.slice(0, 2)) * 60 + Number(rules.late.slice(3, 5));
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const history = all.filter((h) => !(h.date === rec.today && h.status === "absent" && nowMin <= lateAt));

  const base = `/${role}`;
  const tabs: PortalTab[] =
    role === "parent"
      ? [
          { href: base, label: "Today", icon: Home },
          { href: `${base}/history`, label: "History", icon: CalendarDays },
          { href: `${base}/contact`, label: "Contact", icon: Phone },
        ]
      : [
          { href: base, label: "Today", icon: Home },
          { href: `${base}/history`, label: "My record", icon: CalendarDays },
          { href: `${base}/profile`, label: "Profile", icon: UserRound },
        ];
  const first = p.first_name.split(" ")[0];

  async function signOut() {
    await api(role === "parent" ? "/auth/parent/logout" : "/auth/staff/logout", { method: "POST", body: {} }).catch(() => undefined);
    router.replace("/login");
  }

  return (
    <ToastProvider>
      <PortalCtx.Provider value={{ inst, person, rules, now, todayKey: rec.today, dayKey: rec.last_school_day, isWorkingDay: rec.is_working_day, history, record, children: kids ?? [] }}>
        <PortalShell
          inst={inst}
          portalLabel={role === "parent" ? "Parent portal" : inst.type === "school" ? "Staff portal" : "Employee portal"}
          person={{
            name: role === "parent" ? `Parent of ${first}` : name,
            initials: role === "parent" ? "P" : person.initials,
            meta: role === "parent" ? `${first} · ${p.code}` : `${p.title ?? p.group ?? "Staff"} · ${p.code}`,
          }}
          tabs={tabs}
          onSignOut={() => void signOut()}
          extraMenu={role === "parent" ? { label: "Add another child", icon: UserRoundPlus, onClick: () => setAdding(true) } : undefined}
        >
          {role === "parent" && kids && (
            <div className="mb-4 flex flex-wrap gap-2">
              {kids.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setActive(k.id)}
                  className={cn("flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors", k.id === active ? "border-[color:var(--brand-fg)] bg-[color:var(--brand-fg)]/10 text-heading" : "border-line bg-card text-muted hover:bg-subtle")}
                >
                  {k.first_name.split(" ")[0]}
                  <span className="font-mono text-[10px] font-medium text-faint">{k.school}</span>
                </button>
              ))}
              <button type="button" onClick={() => setAdding(true)} className="flex shrink-0 items-center gap-1 rounded-full border border-dashed border-line-strong px-3 py-1.5 text-xs font-semibold text-muted hover:bg-subtle">
                <Plus className="h-3.5 w-3.5" /> Add child
              </button>
            </div>
          )}
          {page}
          {role === "parent" && kids && kids.length > 1 && active && (
            <p className="mt-6 text-center">
              <button
                type="button"
                className="inline-flex items-center gap-1 text-[11.5px] text-muted underline"
                onClick={async () => {
                  await api("/auth/parent/logout", { method: "POST", body: { person_id: active } }).catch(() => undefined);
                  setActive(null);
                  await loadKids().catch(() => router.replace("/login"));
                }}
              >
                <X className="h-3 w-3" /> Remove {first} from this device
              </button>
            </p>
          )}
        </PortalShell>
        {adding && (
          <AddChild
            onClose={() => setAdding(false)}
            onAdded={async (id) => {
              setAdding(false);
              await loadKids();
              setActive(id);
            }}
          />
        )}
      </PortalCtx.Provider>
    </ToastProvider>
  );
}

/** Sign in for one more child, at this school or another. Each child has their own ID and password from their school. */
function AddChild({ onClose, onAdded }: { onClose: () => void; onAdded: (personId: string) => void }) {
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <Modal open onClose={onClose} title="Add another child" icon={UserRoundPlus}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr("");
          try {
            const r = await api<{ person_id: string }>("/auth/parent/login", { method: "POST", body: { child_id: id.trim(), password: pw } });
            onAdded(r.person_id);
          } catch (ex) {
            const c = (ex as ApiError).code;
            setErr(c === "invalid_credentials" ? "That ID or password isn’t right." : (ex as Error).message);
            setBusy(false);
          }
        }}
      >
        <p className="text-sm text-muted">Use the ID and password from that child&apos;s school. It can be a different school; you&apos;ll switch between children at the top.</p>
        {err && (
          <Banner tone="rose" icon={ShieldX}>
            {err}
          </Banner>
        )}
        <input className={inputClass} value={id} onChange={(e) => setId(e.target.value)} placeholder="Child's ID, e.g. K7M2Q-15" autoFocus required />
        <input className={inputClass} type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Password from the school" required />
        <PrimaryButton type="submit" loading={busy} disabled={busy}>
          {busy ? "Checking…" : "Add child"}
        </PrimaryButton>
      </form>
    </Modal>
  );
}
