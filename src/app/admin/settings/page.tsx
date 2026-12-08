"use client";

import { useEffect, useState } from "react";
import { Bell, Building2, Clock, Info, Lock, Save } from "lucide-react";
import { Button, Field, PageHeader, Panel, PanelHeader, Segmented, fieldClass, useToast } from "@/components/app/ui";
import { useAdmin } from "@/features/admin/AdminContext";
import { api, type Rule } from "@/features/school/api";
import { cn } from "@/lib/utils";

const addMinutes = (hhmm: string, n: number) => {
  const t = (Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5)) + n) % 1440;
  const h = Math.floor(t / 60);
  return `${h % 12 || 12}:${String(t % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
type Settings = {
  institution: { name: string; type: string; city: string | null; phone: string | null; email: string | null; contact_person: string | null; sms_enabled: boolean; email_enabled: boolean };
  settings: { notify_by_sms: boolean; notify_by_email: boolean; notify_events: string[]; min_scan_gap_minutes: number };
  rules: (Rule & { applies_to: "student" | "staff" })[];
};

export default function SettingsPage() {
  const { inst, refresh } = useAdmin();
  const toast = useToast();
  const [s, setS] = useState<Settings | null>(null);
  const [who, setWho] = useState<"student" | "staff">(inst.type === "school" ? "student" : "staff");
  const [contact, setContact] = useState({ phone: "", email: "", contact_person: "" });
  const [rules, setRules] = useState<Record<string, Rule>>({});
  const [notify, setNotify] = useState<Settings["settings"] | null>(null);
  const [err, setErr] = useState("");

  const load = async () => {
    const d = await api<Settings>("/school/settings");
    setS(d);
    setContact({ phone: d.institution.phone ?? "", email: d.institution.email ?? "", contact_person: d.institution.contact_person ?? "" });
    setRules(Object.fromEntries(d.rules.map((r) => [r.applies_to, r])));
    setNotify(d.settings);
  };
  useEffect(() => {
    load().catch((e) => setErr(e.message));
  }, []);

  async function save(what: string, fn: () => Promise<unknown>) {
    setErr("");
    try {
      await fn();
      await load();
      await refresh();
      toast(`${what} saved`);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  if (!s || !notify) return <PageHeader eyebrow="Settings" title="Settings" sub={err || "Loading…"} />;
  const r = rules[who];
  const setR = (k: keyof Rule, v: string | number | number[]) => setRules((m) => ({ ...m, [who]: { ...m[who], [k]: v } }));
  const ev = (e: string) => notify.notify_events.includes(e);
  const toggleEv = (e: string) => setNotify((n) => n && { ...n, notify_events: ev(e) ? n.notify_events.filter((x) => x !== e) : [...n.notify_events, e] });

  return (
    <div>
      <PageHeader eyebrow="Settings" title="Settings" sub="School times, parent messages and how parents reach you." />
      {err && <p className="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{err}</p>}

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel>
          <PanelHeader title="School times" sub="Used to decide who is late, absent or left early" right={<Clock className="h-4 w-4 text-faint" />} />
          <div className="space-y-4 p-5">
            {inst.type === "school" && (
              <Segmented layoutId="rule-who" value={who} onChange={setWho} options={[{ value: "student", label: "Students" }, { value: "staff", label: "Staff" }]} />
            )}
            {r && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <Field label="Doors open">
                    <input type="time" className={fieldClass} value={r.start_time} onChange={(e) => setR("start_time", e.target.value)} />
                  </Field>
                  <Field label="Late after">
                    <input type="time" className={fieldClass} value={r.late_after} onChange={(e) => setR("late_after", e.target.value)} />
                  </Field>
                  <Field label="Closing time">
                    <input type="time" className={fieldClass} value={r.end_time} onChange={(e) => setR("end_time", e.target.value)} />
                  </Field>
                  <Field label="Leaving before this is early">
                    <input type="time" className={fieldClass} value={r.early_exit_before} onChange={(e) => setR("early_exit_before", e.target.value)} />
                  </Field>
                  <Field label="Leaving late: minutes after closing" hint={`Leaving after ${addMinutes(r.end_time, r.leave_late_grace_minutes ?? 30)} counts as left late`}>
                    <input
                      type="number"
                      min={0}
                      max={240}
                      step={5}
                      className={fieldClass}
                      value={r.leave_late_grace_minutes ?? 30}
                      onChange={(e) => setR("leave_late_grace_minutes", Math.max(0, Math.min(240, Number(e.target.value) || 0)))}
                    />
                  </Field>
                </div>
                <p className="text-xs text-muted">
                  Arriving before the doors-open time shows as <strong className="text-heading">early</strong>. Anyone who scanned in but not out shows{" "}
                  <strong className="text-heading">no check-out</strong> from an hour after closing.
                </p>
                <div>
                  <p className="mb-1.5 text-[12px] font-semibold text-body">School days</p>
                  <div className="flex flex-wrap gap-1.5">
                    {DAYS.map((d, i) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setR("working_days", r.working_days.includes(i) ? r.working_days.filter((x) => x !== i) : [...r.working_days, i].sort())}
                        className={cn("rounded-lg border px-3 py-1.5 text-xs font-semibold", r.working_days.includes(i) ? "border-[color:var(--brand-fg)] bg-[color:var(--brand-fg)]/10 text-heading" : "border-line text-muted")}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
                <Button
                  icon={Save}
                  onClick={() =>
                    save("School times", () =>
                      api(`/school/rules/${who}`, {
                        method: "PATCH",
                        body: {
                          start_time: r.start_time, late_after: r.late_after, end_time: r.end_time, early_exit_before: r.early_exit_before,
                          working_days: r.working_days, leave_late_grace_minutes: r.leave_late_grace_minutes ?? 30,
                        },
                      }),
                    )
                  }
                >
                  Save times
                </Button>
              </>
            )}
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Parent messages" right={<Bell className="h-4 w-4 text-faint" />} />
          <div className="space-y-4 p-5 text-sm">
            <div className="space-y-2">
              {(
                [
                  ["check_in", "When their child arrives"],
                  ["check_out", "When their child leaves"],
                  ["absent", "When their child doesn't come to school at all (sent at closing time)"],
                ] as const
              ).map(([k, l]) => (
                <label key={k} className="flex cursor-pointer items-center gap-2.5">
                  <input type="checkbox" className="h-4 w-4" checked={ev(k)} onChange={() => toggleEv(k)} />
                  <span className="text-body">{l}</span>
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-4 border-t border-line pt-4">
              <label className="flex cursor-pointer items-center gap-2.5">
                <input type="checkbox" className="h-4 w-4" disabled={!s.institution.sms_enabled} checked={notify.notify_by_sms && s.institution.sms_enabled} onChange={(e) => setNotify({ ...notify, notify_by_sms: e.target.checked })} />
                <span className="text-body">By SMS</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5">
                <input type="checkbox" className="h-4 w-4" checked={notify.notify_by_email} onChange={(e) => setNotify({ ...notify, notify_by_email: e.target.checked })} />
                <span className="text-body">By email</span>
              </label>
            </div>
            {!s.institution.sms_enabled && (
              <p className="flex items-start gap-1.5 text-xs text-muted">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> SMS isn&apos;t switched on for your school yet. Ask Diamond Attendance to turn it on.
              </p>
            )}
            <Button
              icon={Save}
              onClick={() =>
                save("Message settings", () =>
                  api("/school/settings", { method: "PATCH", body: { notify_events: notify.notify_events.filter((e) => e !== "credentials"), notify_by_sms: notify.notify_by_sms, notify_by_email: notify.notify_by_email } }),
                )
              }
            >
              Save message settings
            </Button>
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="How parents reach you" sub="Shown to parents and staff in their portal" right={<Building2 className="h-4 w-4 text-faint" />} />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="School phone">
              <input className={fieldClass} value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} placeholder="030 000 0000" />
            </Field>
            <Field label="School email">
              <input className={fieldClass} type="email" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} placeholder="office@school.edu.gh" />
            </Field>
            <Field label="Contact person">
              <input className={fieldClass} value={contact.contact_person} onChange={(e) => setContact({ ...contact, contact_person: e.target.value })} />
            </Field>
            <div className="flex items-end">
              <Button icon={Save} onClick={() => save("Contact details", () => api("/school/settings", { method: "PATCH", body: contact }))}>
                Save contacts
              </Button>
            </div>
          </div>
        </Panel>

        <PasswordPanel />
      </div>
      <p className="mt-6 flex items-center gap-1.5 text-xs text-muted">
        <Info className="h-3.5 w-3.5" /> Your logo and colours are set by Diamond Attendance.
      </p>
    </div>
  );
}

function PasswordPanel() {
  const toast = useToast();
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [err, setErr] = useState("");
  const ok = next.length >= 12 && next === again && cur;
  return (
    <Panel>
      <PanelHeader title="Your password" sub="Your sign-in still needs the code from your authenticator app" right={<Lock className="h-4 w-4 text-faint" />} />
      <div className="grid gap-4 p-5 sm:grid-cols-3">
        <Field label="Current password">
          <input type="password" autoComplete="current-password" className={fieldClass} value={cur} onChange={(e) => setCur(e.target.value)} />
        </Field>
        <Field label="New password" hint="At least 12 characters">
          <input type="password" autoComplete="new-password" className={fieldClass} value={next} onChange={(e) => setNext(e.target.value)} />
        </Field>
        <Field label="New password again">
          <input type="password" autoComplete="new-password" className={fieldClass} value={again} onChange={(e) => setAgain(e.target.value)} />
        </Field>
        <div className="sm:col-span-3 flex items-center justify-between gap-3">
          <p className="text-xs text-rose-600">{err || (again && next !== again ? "The new passwords differ." : "")}</p>
          <Button
            icon={Save}
            disabled={!ok}
            onClick={async () => {
              setErr("");
              try {
                await api("/school/account/password", { method: "POST", body: { current: cur, next } });
                setCur("");
                setNext("");
                setAgain("");
                toast("Password changed");
              } catch (e) {
                setErr((e as Error).message);
              }
            }}
          >
            Change password
          </Button>
        </div>
      </div>
    </Panel>
  );
}
