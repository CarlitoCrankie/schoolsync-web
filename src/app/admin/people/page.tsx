"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, Copy, Download, Fingerprint, Upload, KeyRound, Mail, MessageSquareText, Pencil, Plus, Power, Printer, RotateCcw, Search, Trash2, UserMinus, Users } from "lucide-react";
import { Button, EmptyState, Field, Modal, PageHeader, Panel, PanelHeader, Pill, Segmented, fieldClass, useToast } from "@/components/app/ui";
import { useAdmin } from "@/features/admin/AdminContext";
import { ApiError, ago, api, fullName, type Person, type ScannerSync } from "@/features/school/api";
import { useQueryParam } from "@/lib/useQuery";
import { exportPeople } from "@/features/admin/peopleSheet";
import Link from "next/link";
import { cn } from "@/lib/utils";

type Tab = "all" | "student" | "staff" | "needs" | "removed";

const MISSING: Record<string, string> = { class: "Class", parent_contact: "Parent contact", role: "Role" };

export default function PeoplePage() {
  const { nouns, now, refresh, inst, todayKey } = useAdmin();
  const toast = useToast();
  const [people, setPeople] = useState<Person[] | null>(null);
  const [sync, setSync] = useState<ScannerSync | null>(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("all");
  const [editing, setEditing] = useState<Person | null>(null);
  const [removing, setRemoving] = useState<Person | null>(null);
  const [signIn, setSignIn] = useState<Person | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const filter = useQueryParam("filter");
  useEffect(() => {
    if (filter === "needs") setTab("needs");
  }, [filter]);

  const load = useCallback(async () => {
    try {
      const [p, s] = await Promise.all([api<Person[]>("/school/people"), api<ScannerSync>("/school/scanner-sync")]);
      setPeople(p);
      setSync(s);
      setErr("");
    } catch (e) {
      setErr((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const after = async (msg: string) => {
    toast(msg);
    await Promise.all([load(), refresh()]);
  };

  const list = people ?? [];
  const active = list.filter((p) => p.status === "active");
  const groups = useMemo(() => [...new Set(active.map((p) => p.grade_class).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, "en", { numeric: true })), [active]);
  const needs = active.filter((p) => p.missing.length);
  const shown = list.filter((p) => {
    if (tab === "removed" ? p.status !== "removed" : p.status !== "active") return false;
    if (tab === "student" || tab === "staff") if (p.person_type !== tab) return false;
    if (tab === "needs" && !p.missing.length) return false;
    if (group !== "all" && p.grade_class !== group) return false;
    const hay = `${fullName(p)} ${p.unique_code} ${p.badge ?? ""} ${p.grade_class ?? ""} ${p.guardians.map((g) => `${g.name} ${g.phone ?? ""}`).join(" ")}`.toLowerCase();
    return hay.includes(q.trim().toLowerCase());
  });
  const picked = list.filter((p) => selected.has(p.id));
  const exportList = picked.length ? picked : shown.filter((p) => p.status === "active");
  const allShownPicked = shown.length > 0 && shown.every((p) => selected.has(p.id));
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const toggleShown = () =>
    setSelected((s) => {
      const n = new Set(s);
      for (const p of shown) {
        if (allShownPicked) n.delete(p.id);
        else n.add(p.id);
      }
      return n;
    });
  const answers = (sync?.still_on_scanner.length ?? 0) + (sync?.missing_from_scanner.length ?? 0);

  async function act(fn: () => Promise<unknown>, msg: string) {
    try {
      await fn();
      await after(msg);
    } catch (e) {
      toast((e as Error).message, "warning");
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="People"
        title="People"
        sub="Everyone registered on your scanner. New people appear here automatically when they're added in ZKTime; fill in their class and parent contacts."
        actions={
          <>
            <Link href="/admin/import">
              <Button variant="secondary" icon={Upload}>
                Upload changes
              </Button>
            </Link>
            <Button
              icon={Download}
              disabled={!exportList.length}
              onClick={() => {
                exportPeople(exportList, inst.name, todayKey);
                toast(`${exportList.length} ${exportList.length === 1 ? "person" : "people"} exported. Edit the file, then upload it under Import details.`);
              }}
            >
              {picked.length ? `Export ${picked.length} selected` : `Export ${exportList.length === active.length ? "all" : exportList.length}`}
            </Button>
          </>
        }
      />
      {err && <p className="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{err}</p>}

      {sync && answers > 0 && (
        <Panel className="mb-6 border-amber-300 dark:border-amber-500/30">
          <PanelHeader title="The scanner and this list disagree" sub="Answer once; nothing is deleted without your say-so." right={<Fingerprint className="h-4 w-4 text-amber-500" />} />
          <ul className="divide-y divide-line">
            {sync.still_on_scanner.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <span>
                  <strong className="text-heading">{fullName(p)}</strong> was removed here but is still on the scanner (badge {p.badge}).
                </span>
                <span className="flex gap-2">
                  <Button size="sm" variant="danger" onClick={() => act(() => api(`/school/people/${p.id}/still-on-scanner`, { method: "POST", body: { remove: true } }), "They'll be removed from the scanner within a few minutes")}>
                    Remove from scanner
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => act(() => api(`/school/people/${p.id}/still-on-scanner`, { method: "POST", body: { remove: false } }), "Left on the scanner; their scans are ignored")}>
                    Leave it
                  </Button>
                </span>
              </li>
            ))}
            {sync.missing_from_scanner.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <span>
                  <strong className="text-heading">{fullName(p)}</strong> is no longer on the scanner (badge {p.badge}). Remove them here too?
                </span>
                <span className="flex gap-2">
                  <Button size="sm" variant="danger" onClick={() => act(() => api(`/school/people/${p.id}/missing-from-scanner`, { method: "POST", body: { remove: true } }), "Removed")}>
                    Remove here
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => act(() => api(`/school/people/${p.id}/missing-from-scanner`, { method: "POST", body: { remove: false } }), "Kept")}>
                    Keep them
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel>
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, ID, badge, parent…" className={cn(fieldClass, "py-2 pl-9")} />
          </div>
          {groups.length > 0 && (
            <select value={group} onChange={(e) => setGroup(e.target.value)} className={cn(fieldClass, "w-auto py-2")}>
              <option value="all">All {nouns.groups.toLowerCase()}</option>
              {groups.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          )}
          {picked.length > 0 && (
            <span className="flex items-center gap-2 rounded-full bg-[color:var(--brand-fg)]/10 px-3 py-1 text-xs font-semibold text-heading">
              {picked.length} selected
              <button type="button" className="text-muted hover:text-heading hover:underline" onClick={() => setSelected(new Set())}>
                Clear
              </button>
            </span>
          )}
          <Segmented
            layoutId="people-tab"
            value={tab}
            onChange={setTab}
            options={[
              { value: "all", label: `All (${active.length})` },
              { value: "student", label: nouns.students },
              { value: "staff", label: nouns.staff },
              { value: "needs", label: `Needs details${needs.length ? ` (${needs.length})` : ""}` },
              { value: "removed", label: "Removed" },
            ]}
          />
        </div>
        {!people ? (
          <EmptyState icon={Users} title="Loading…" />
        ) : shown.length === 0 ? (
          <EmptyState
            icon={tab === "needs" ? Check : Users}
            title={tab === "needs" ? "Everyone has their details" : list.length ? "No one matches" : "No one yet"}
            body={list.length ? undefined : "People appear here a minute or two after they're registered in ZKTime on the school PC."}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-muted">
                  <th className="w-10 py-2.5 pl-5">
                    {tab !== "removed" && (
                      <input type="checkbox" aria-label="Select everyone shown" className="h-4 w-4 accent-[color:var(--brand-fg)]" checked={allShownPicked} onChange={toggleShown} />
                    )}
                  </th>
                  <th className="px-3 py-2.5 font-semibold">Name</th>
                  <th className="px-3 py-2.5 font-semibold">ID · badge</th>
                  <th className="px-3 py-2.5 font-semibold">{nouns.group} / role</th>
                  <th className="px-3 py-2.5 font-semibold">Parent / guardian</th>
                  <th className="px-5 py-2.5 text-right font-semibold"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((p) => (
                  <tr key={p.id} className={cn("hover:bg-subtle/60", selected.has(p.id) && "bg-[color:var(--brand-fg)]/[0.06]")}>
                    <td className="py-2.5 pl-5">
                      {p.status === "active" && (
                        <input type="checkbox" aria-label={`Select ${fullName(p)}`} className="h-4 w-4 accent-[color:var(--brand-fg)]" checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-heading">{fullName(p)}</p>
                      <p className="text-xs text-muted">
                        {p.person_type === "student" ? nouns.student.replace(/^./, (c) => c.toUpperCase()) : "Staff"}
                        {p.source === "scanner" && ` · from scanner ${ago(p.created_at, now.getTime())}`}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs text-body">
                      {p.unique_code}
                      <span className="block text-faint">{p.badge ? `badge ${p.badge}` : "no badge"}</span>
                    </td>
                    <td className="px-3 py-2.5 text-xs">{(p.person_type === "student" ? p.grade_class : p.title) || <Pill tone="amber">Missing</Pill>}</td>
                    <td className="px-3 py-2.5 text-xs">
                      {p.person_type === "staff" ? (
                        <span className="text-faint">—</span>
                      ) : p.guardians.length ? (
                        <>
                          <span className="text-heading">{p.guardians[0].name}</span>
                          <span className="block font-mono text-muted">{p.guardians[0].phone ?? p.guardians[0].email}</span>
                        </>
                      ) : (
                        <Pill tone="amber">Missing</Pill>
                      )}
                    </td>
                    <td className="px-5 py-2.5 text-right">
                      {p.status === "removed" ? (
                        <Button size="sm" variant="secondary" icon={RotateCcw} onClick={() => act(() => api(`/school/people/${p.id}/restore`, { method: "POST", body: {} }), `${fullName(p)} restored`)}>
                          Restore
                        </Button>
                      ) : (
                        <span className="flex justify-end gap-1.5">
                          {p.missing.length > 0 && (
                            <span className="hidden items-center text-[11px] text-amber-600 lg:flex">
                              <AlertTriangle className="mr-1 h-3 w-3" />
                              {p.missing.map((m) => MISSING[m]).join(", ")}
                            </span>
                          )}
                          <Button size="sm" variant={p.missing.length ? "primary" : "secondary"} icon={Pencil} onClick={() => setEditing(p)}>
                            {p.missing.length ? "Complete" : "Edit"}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={KeyRound}
                            onClick={() => setSignIn(p)}
                            aria-label={p.person_type === "student" ? "Parent sign-in" : "Staff sign-in"}
                            className={p.sign_in?.status === "active" ? "text-emerald-600" : undefined}
                          />
                          <Button size="sm" variant="ghost" icon={UserMinus} onClick={() => setRemoving(p)} aria-label="Remove" />
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {editing && <EditPerson person={editing} groups={groups} onClose={() => setEditing(null)} onSaved={(m) => { setEditing(null); void after(m); }} />}
      {signIn &&
        (signIn.person_type === "student" ? (
          <ParentSignIn person={signIn} onClose={() => setSignIn(null)} onChanged={() => void load()} />
        ) : (
          <StaffSignIn person={signIn} onClose={() => setSignIn(null)} onChanged={() => void load()} />
        ))}
      {removing && (
        <RemovePerson
          person={removing}
          onClose={() => setRemoving(null)}
          onDone={(m) => {
            setRemoving(null);
            void after(m);
          }}
        />
      )}
    </div>
  );
}

type G = { name: string; phone: string; email: string; relationship: string };

function EditPerson({ person, groups, onClose, onSaved }: { person: Person; groups: string[]; onClose: () => void; onSaved: (msg: string) => void }) {
  const { nouns } = useAdmin();
  const [f, setF] = useState({
    first_name: person.first_name, last_name: person.last_name, person_type: person.person_type, unique_code: person.unique_code,
    grade_class: person.grade_class ?? "", title: person.title ?? "",
  });
  const [gs, setGs] = useState<G[]>(person.guardians.length ? person.guardians.map((g) => ({ name: g.name, phone: g.phone ?? "", email: g.email ?? "", relationship: g.relationship })) : [{ name: "", phone: "", email: "", relationship: "Mother" }]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  const setG = (i: number, k: keyof G, v: string) => setGs((l) => l.map((g, j) => (j === i ? { ...g, [k]: v } : g)));

  async function save() {
    setBusy(true);
    setErr("");
    try {
      await api(`/school/people/${person.id}`, {
        method: "PATCH",
        body: {
          first_name: f.first_name.trim(), last_name: f.last_name.trim(), person_type: f.person_type, unique_code: f.unique_code.trim(),
          grade_class: f.person_type === "student" ? f.grade_class.trim() || null : null, title: f.title.trim() || null,
        },
      });
      if (f.person_type === "student") {
        const list = gs.filter((g) => g.name.trim() || g.phone.trim() || g.email.trim());
        await api(`/school/people/${person.id}/guardians`, { method: "PUT", body: { guardians: list.map((g) => ({ name: g.name.trim() || null, phone: g.phone.trim() || null, email: g.email.trim() || null, relationship: g.relationship.trim() || null })) } });
      }
      onSaved(`${f.first_name} ${f.last_name} saved`);
    } catch (e) {
      const ex = e as ApiError;
      setErr(ex.index !== undefined ? `Parent ${ex.index + 1}: ${ex.message}` : ex.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={person.missing.length ? `Complete ${fullName(person)}` : `Edit ${fullName(person)}`}
      icon={Pencil}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button icon={Check} disabled={busy || !f.first_name.trim() || !f.unique_code.trim()} onClick={save}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name(s)">
            <input className={fieldClass} value={f.first_name} onChange={set("first_name")} />
          </Field>
          <Field label="Surname">
            <input className={fieldClass} value={f.last_name} onChange={set("last_name")} />
          </Field>
          <Field label="Type">
            <select className={fieldClass} value={f.person_type} onChange={set("person_type")}>
              <option value="student">{nouns.student.replace(/^./, (c) => c.toUpperCase())}</option>
              <option value="staff">Staff</option>
            </select>
          </Field>
          <Field label={f.person_type === "student" ? `${nouns.student.replace(/^./, (c) => c.toUpperCase())} ID` : "Staff ID"} hint={person.badge ? `Scanner badge ${person.badge}` : undefined}>
            <input className={cn(fieldClass, "font-mono")} value={f.unique_code} onChange={set("unique_code")} />
          </Field>
          {f.person_type === "student" ? (
            <Field label={nouns.group}>
              <input className={fieldClass} list="groups" value={f.grade_class} onChange={set("grade_class")} placeholder="e.g. JHS 1A" />
              <datalist id="groups">
                {groups.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </Field>
          ) : (
            <Field label="Role">
              <input className={fieldClass} value={f.title} onChange={set("title")} placeholder="e.g. Class teacher, Security" />
            </Field>
          )}
        </div>

        {f.person_type === "student" && (
          <div className="space-y-3">
            <p className="text-[12px] font-semibold text-body">Parents / guardians <span className="font-normal text-muted">(messages go to the first one)</span></p>
            {gs.map((g, i) => (
              <div key={i} className="grid gap-2 rounded-xl border border-line bg-card-muted p-3 sm:grid-cols-[1.2fr_0.8fr_1fr_1.2fr_auto]">
                <input className={fieldClass} value={g.name} onChange={(e) => setG(i, "name", e.target.value)} placeholder="Name" />
                <input className={fieldClass} value={g.relationship} onChange={(e) => setG(i, "relationship", e.target.value)} placeholder="Mother" />
                <input className={cn(fieldClass, "font-mono")} type="tel" value={g.phone} onChange={(e) => setG(i, "phone", e.target.value)} placeholder="024 000 0000" />
                <input className={fieldClass} type="email" value={g.email} onChange={(e) => setG(i, "email", e.target.value)} placeholder="Email (optional)" />
                <button type="button" onClick={() => setGs((l) => l.filter((_, j) => j !== i))} className="rounded-lg p-2 text-faint hover:bg-subtle hover:text-rose-600" aria-label="Remove parent">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            {gs.length < 3 && (
              <Button size="sm" variant="secondary" icon={Plus} onClick={() => setGs((l) => [...l, { name: "", phone: "", email: "", relationship: "Father" }])}>
                Add another parent
              </Button>
            )}
            <p className="text-[11.5px] text-muted">A parent already on file for a brother or sister (same phone or email) is linked, not duplicated.</p>
          </div>
        )}
        {err && <p className="text-xs text-rose-600 dark:text-rose-400">{err}</p>}
      </div>
    </Modal>
  );
}

function RemovePerson({ person, onClose, onDone }: { person: Person; onClose: () => void; onDone: (msg: string) => void }) {
  const [fromScanner, setFromScanner] = useState(!!person.badge);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <Modal
      open
      onClose={onClose}
      title={`Remove ${fullName(person)}?`}
      icon={UserMinus}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const r = await api<{ commands: number }>(`/school/people/${person.id}/remove`, { method: "POST", body: { from_scanner: fromScanner } });
                onDone(r.commands ? `${fullName(person)} removed; the school PC will delete their badge within a few minutes` : `${fullName(person)} removed`);
              } catch (e) {
                setErr((e as Error).message);
                setBusy(false);
              }
            }}
          >
            Remove
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm text-body">
        <p>They leave every list and their parents get no more messages. Their past attendance is kept, and you can restore them from the Removed tab.</p>
        {person.badge && (
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line p-3">
            <input type="checkbox" className="mt-0.5 h-4 w-4" checked={fromScanner} onChange={(e) => setFromScanner(e.target.checked)} />
            <span>
              <strong className="text-heading">Also remove them from the scanner</strong>
              <span className="block text-xs text-muted">The school PC deletes badge {person.badge} from ZKTime (a backup is kept on the PC).</span>
            </span>
          </label>
        )}
        {err && <p className="text-xs text-rose-600">{err}</p>}
      </div>
    </Modal>
  );
}

/* ───────────── parent sign-in (one per child, made by the school) ───────────── */

function printSlip(school: string, child: string, login: string, password: string) {
  const w = window.open("", "_blank", "width=480,height=640");
  if (!w) return;
  const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Parent sign-in</title><style>
    body{font-family:system-ui,sans-serif;margin:32px;color:#0b1b3f}h1{font-size:18px;margin:0 0 4px}p{margin:4px 0;font-size:14px}
    .box{border:2px dashed #94a3b8;border-radius:12px;padding:18px;margin-top:16px}.k{font:700 20px ui-monospace,monospace;letter-spacing:.06em}
    ol{font-size:13px;padding-left:18px}</style></head><body>
    <h1>${esc(school)}</h1><p>Parent sign-in for <b>${esc(child)}</b></p>
    <div class="box"><p>Child's ID</p><p class="k">${esc(login)}</p><p style="margin-top:12px">Password</p><p class="k">${esc(password)}</p></div>
    <ol><li>Go to <b>diamondattendance.com</b> and tap Sign in.</li><li>Choose School, then ${esc(school)}, then Parent / Guardian.</li>
    <li>Type the ID and password above.</li></ol>
    <p style="font-size:12px;color:#64748b">Keep this slip private. If you lose it, ask the school for a new password.</p>
    <script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
}

function ParentSignIn({ person, onClose, onChanged }: { person: Person; onClose: () => void; onChanged: () => void }) {
  const { inst, now } = useAdmin();
  const [shown, setShown] = useState<{ login: string; password: string } | null>(null);
  const [sent, setSent] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const g = person.guardians[0];
  const s = person.sign_in;

  async function make(deliver: "show" | "sms" | "email") {
    setBusy(true);
    setErr("");
    setSent("");
    try {
      const r = await api<{ login: string; password?: string; sent_to?: string }>(`/school/people/${person.id}/parent-login`, { method: "POST", body: { deliver } });
      if (r.password) setShown({ login: r.login, password: r.password });
      else setSent(`Sent to ${r.sent_to}. It arrives once messages are switched on for your school.`);
      onChanged();
    } catch (e) {
      const c = (e as ApiError).code;
      setErr(c === "sms_off" ? "SMS isn't switched on for your school yet." : c === "email_off" ? "Email isn't switched on for your school." : c === "no_parent_phone" ? "Add the parent's phone number first." : c === "no_parent_email" ? "Add the parent's email first." : (e as Error).message);
    }
    setBusy(false);
  }

  return (
    <Modal open onClose={onClose} title={`Parent sign-in for ${fullName(person)}`} icon={KeyRound}>
      <div className="space-y-4 text-sm">
        <p className="text-body">
          Parents sign in with the child&apos;s ID <span className="font-mono font-semibold text-heading">{person.unique_code}</span> and a password the system makes. They can&apos;t change it; you can reset it here any time.
        </p>
        <p className="text-xs text-muted">
          {!s ? "No parent sign-in yet." : s.status === "disabled" ? "Sign-in is turned off." : s.last_login_at ? `Parent last signed in ${ago(s.last_login_at, now.getTime())}.` : `Password made ${ago(s.password_set_at, now.getTime())}; not used yet.`}
        </p>

        {shown ? (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
            <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">Shown once. Print the slip or read it to the parent.</p>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-muted">ID</dt>
              <dd className="font-mono font-bold text-heading">{shown.login}</dd>
              <dt className="text-muted">Password</dt>
              <dd className="font-mono text-lg font-bold tracking-wider text-heading">{shown.password}</dd>
            </dl>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" icon={Printer} onClick={() => printSlip(inst.name, fullName(person), shown.login, shown.password)}>
                Print slip
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={copied ? Check : Copy}
                onClick={() => {
                  navigator.clipboard?.writeText(`${inst.name}: parent sign-in for ${person.first_name}. ID: ${shown.login} Password: ${shown.password} (diamondattendance.com)`);
                  setCopied(true);
                }}
              >
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <Button icon={KeyRound} disabled={busy} onClick={() => make("show")}>
              {s ? "Reset and show a new password" : "Make a password and show it"}
            </Button>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" icon={MessageSquareText} disabled={busy || !g?.phone} onClick={() => make("sms")}>
                {s ? "Reset and" : "Make and"} text it{g?.phone ? ` to ${g.phone}` : ""}
              </Button>
              <Button size="sm" variant="secondary" icon={Mail} disabled={busy || !g?.email} onClick={() => make("email")}>
                {s ? "Reset and" : "Make and"} email it
              </Button>
            </div>
            {s && <p className="text-xs text-muted">Resetting signs the parent out and the old password stops working.</p>}
          </div>
        )}
        {sent && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200">{sent}</p>}
        {err && <p className="text-xs text-rose-600">{err}</p>}
        {s && s.status !== "disabled" && (
          <button
            type="button"
            className="flex items-center gap-1 text-xs text-muted underline"
            onClick={async () => {
              await api(`/school/people/${person.id}/parent-login/disable`, { method: "POST", body: {} }).catch(() => undefined);
              onChanged();
              onClose();
            }}
          >
            <Power className="h-3 w-3" /> Turn off this parent sign-in
          </button>
        )}
      </div>
    </Modal>
  );
}

/* ───────────── staff sign-in (invite link; they choose their own password) ───────────── */

function StaffSignIn({ person, onClose, onChanged }: { person: Person; onClose: () => void; onChanged: () => void }) {
  const { now } = useAdmin();
  const [email, setEmail] = useState(person.sign_in?.login.includes("@") ? person.sign_in.login : "");
  const [link, setLink] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [mailed, setMailed] = useState<{ ok: boolean; error?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const s = person.sign_in;
  const wa = `https://wa.me/?text=${encodeURIComponent(`Your Diamond Attendance staff sign-in is ready. Open this link to choose your password (it works once, for 7 days): ${link}`)}`;

  return (
    <Modal open onClose={onClose} title={`Staff sign-in for ${fullName(person)}`} icon={KeyRound}>
      <div className="space-y-4 text-sm">
        <p className="text-body">
          Staff choose their own password from a one-time link, then sign in with their ID <span className="font-mono font-semibold text-heading">{person.unique_code}</span> or this email. They see only their own attendance.
        </p>
        <p className="text-xs text-muted">
          {!s ? "Not invited yet." : s.status === "active" ? `Signed up; ${s.last_login_at ? `last signed in ${ago(s.last_login_at, now.getTime())}` : "not signed in since"}.` : s.status === "invited" ? "Invited; hasn't opened the link yet." : "Sign-in is turned off."}
        </p>
        {link ? (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
            {mailed && (
              <p className={cn("mb-2 text-xs font-semibold", mailed.ok ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300")}>
                {mailed.ok ? `Emailed to ${email.trim()}. You can also send the link yourself:` : `Couldn't email it (${mailed.error}). Send the link yourself:`}
              </p>
            )}
            <p className="break-all font-mono text-[11.5px] text-heading">{link}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                icon={copied ? Check : Copy}
                onClick={() => {
                  navigator.clipboard?.writeText(link);
                  setCopied(true);
                }}
              >
                {copied ? "Copied" : "Copy link"}
              </Button>
              <a href={wa} target="_blank" rel="noreferrer">
                <Button size="sm" variant="secondary">
                  Send on WhatsApp
                </Button>
              </a>
            </div>
            <p className="mt-2 text-xs text-amber-800 dark:text-amber-200/80">Works once, for 7 days. Send it only to {person.first_name}.</p>
          </div>
        ) : (
          <div className="space-y-2">
          <div className="flex gap-2">
            <input className={fieldClass} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Their email" />
            <Button
              icon={Mail}
              disabled={busy || !/\S+@\S+\.\S+/.test(email)}
              onClick={async () => {
                setBusy(true);
                setErr("");
                try {
                  const r = await api<{ invite_url: string; emailed?: boolean; email_error?: string }>(`/school/people/${person.id}/staff-login`, {
                    method: "POST",
                    body: { email: email.trim(), send_email: sendEmail },
                  });
                  setLink(r.invite_url);
                  setMailed(sendEmail ? { ok: !!r.emailed, error: r.email_error } : null);
                  onChanged();
                } catch (e) {
                  const c = (e as ApiError).code;
                  setErr(c === "email_in_use" ? "Another staff member already signs in with that email." : (e as Error).message);
                }
                setBusy(false);
              }}
            >
              {s ? "New link" : "Invite"}
            </Button>
          </div>
            <label className="flex items-center gap-2 text-xs text-body">
              <input type="checkbox" className="h-4 w-4 accent-[color:var(--brand-fg)]" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} />
              Email the link to them
            </label>
          </div>
        )}
        {s && !link && <p className="text-xs text-muted">A new link replaces their current password; they choose a new one.</p>}
        {err && <p className="text-xs text-rose-600">{err}</p>}
        {s && s.status !== "disabled" && (
          <button
            type="button"
            className="flex items-center gap-1 text-xs text-muted underline"
            onClick={async () => {
              await api(`/school/people/${person.id}/staff-login/disable`, { method: "POST", body: {} }).catch(() => undefined);
              onChanged();
              onClose();
            }}
          >
            <Power className="h-3 w-3" /> Turn off their sign-in
          </button>
        )}
      </div>
    </Modal>
  );
}
