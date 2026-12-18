"use client";

import { useEffect, useMemo, useState } from "react";
import { InviteBox } from "@/features/console/InviteBox";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Check,
  Copy,
  Cpu,
  GraduationCap,
  ImagePlus,
  KeyRound,
  MapPin,
  MessageSquareText,
  Pencil,
  Plus,
  Power,
  Search,
  Settings2,
  Trash2,
} from "lucide-react";
import { Button, EmptyState, Field, Modal, PageHeader, Panel, Pill, Segmented, fieldClass, useToast } from "@/components/app/ui";
import { InstitutionMark } from "@/features/auth/ui";
import type { Institution, InstitutionType } from "@/features/auth/data";
import { useConsole } from "@/features/console/ConsoleContext";
import { ScannerList } from "@/features/attendance/ScannerList";
import { OpenDashboard } from "@/features/console/OpenDashboard";
import { HEALTH, ago, api, markOf, typeLabel, type ApiInstitution, type ApiSite } from "@/features/console/api";
import { useQueryParam } from "@/lib/useQuery";
import { cn } from "@/lib/utils";

const apiType = (t: InstitutionType) => (t === "school" ? "school" : "corporate");
const slugify = (name: string) =>
  name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");
const MAX_LOGO_BYTES = 280_000;

export default function InstitutionsPage() {
  const { institutions, sites, now, reload } = useConsole();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "disabled">("all");
  const [wizard, setWizard] = useState(false);
  const [manage, setManage] = useState<string | null>(null);
  const isNew = useQueryParam("new");
  const open = useQueryParam("open");
  useEffect(() => {
    if (isNew) setWizard(true);
  }, [isNew]);
  useEffect(() => {
    if (open) setManage(open);
  }, [open]);

  const list = institutions ?? [];
  const shown = list.filter((i) => (status === "all" || i.status === status) && `${i.name} ${i.city ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  const current = list.find((i) => i.id === manage) ?? null;

  return (
    <div>
      <PageHeader
        eyebrow="Institutions"
        title="Institutions"
        sub="Schools and organisations on Diamond Attendance. Disabled ones keep their data but are hidden and stop working."
        actions={
          <Button icon={Plus} onClick={() => setWizard(true)}>
            Onboard institution
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or town…" className={cn(fieldClass, "pl-9")} />
        </div>
        <Segmented
          layoutId="inst-status"
          value={status}
          onChange={setStatus}
          options={[
            { value: "all", label: `All (${list.length})` },
            { value: "active", label: "Active" },
            { value: "disabled", label: `Disabled (${list.filter((i) => i.status === "disabled").length})` },
          ]}
        />
      </div>

      {!institutions ? (
        <Panel>
          <EmptyState icon={Building2} title="Loading…" />
        </Panel>
      ) : shown.length === 0 ? (
        <Panel>
          <EmptyState icon={Building2} title={list.length ? "No institutions match" : "No institutions yet"} body={list.length ? "Try a different search." : "Onboard your first school or organisation."} />
        </Panel>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((i, n) => {
            const m = markOf(i);
            const people = i.students + i.staff;
            return (
              <motion.div key={i.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: n * 0.04 }}>
                <Panel className={cn("overflow-hidden", i.status === "disabled" && "opacity-75")}>
                  <div className="h-14" style={{ background: `linear-gradient(135deg, ${m.brand.primary}, ${m.brand.secondary})` }} />
                  <div className="-mt-7 px-5 pb-5">
                    <InstitutionMark inst={m} size={52} className="ring-4 ring-card" />
                    <div className="mt-3 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-display text-base font-bold text-heading">{i.name}</p>
                        <p className="text-xs text-muted">
                          {typeLabel(i.type)}
                          {i.city ? ` · ${i.city}` : ""} · <span className="font-mono">{i.code}</span>
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        {i.status === "active" ? <Pill tone="emerald">Active</Pill> : <Pill tone="slate">Disabled</Pill>}
                        {i.is_test && <Pill tone="amber">Test</Pill>}
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                      {[
                        ["People", people || "—"],
                        ["In today", i.status === "active" && people ? i.present_today : "—"],
                        ["School PCs", i.sites ? `${i.sites_online}/${i.sites}` : "—"],
                      ].map(([l, v]) => (
                        <div key={String(l)} className="rounded-xl bg-card-muted py-2 ring-1 ring-line">
                          <p className="text-[10.5px] text-muted">{l}</p>
                          <p className="font-mono text-sm font-bold text-heading">{v}</p>
                        </div>
                      ))}
                    </div>
                    <p className="mt-3 truncate font-mono text-[11px] text-faint">
                      {i.status === "disabled"
                        ? `Disabled ${ago(i.disabled_at, now.getTime())}${i.disabled_reason ? ` · ${i.disabled_reason}` : ""}`
                        : [i.email, i.phone].filter(Boolean).join(" · ") || `Added ${ago(i.created_at, now.getTime())}`}
                    </p>
                    <div className="mt-4">
                      <Button size="sm" variant="secondary" icon={Settings2} onClick={() => setManage(i.id)}>
                        Manage
                      </Button>
                    </div>
                  </div>
                </Panel>
              </motion.div>
            );
          })}
        </div>
      )}

      <OnboardWizard open={wizard} onClose={() => setWizard(false)} onDone={() => reload()} />
      {current && (
        <ManageModal
          inst={current}
          sites={(sites ?? []).filter((s) => s.institution_id === current.id)}
          onClose={() => {
            setManage(null);
            void reload();
          }}
          reload={reload}
        />
      )}
    </div>
  );
}

/* ───────────────────────── Manage one institution ───────────────────────── */

type Tab = "details" | "admins" | "pcs" | "messages" | "branding" | "status";

function ManageModal({ inst, sites, onClose, reload }: { inst: ApiInstitution; sites: ApiSite[]; onClose: () => void; reload: () => Promise<void> }) {
  const [tab, setTab] = useState<Tab>("details");
  return (
    <Modal open wide onClose={onClose} title={inst.name} icon={Building2}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <InstitutionMark inst={markOf(inst)} size={40} />
          <div>
            <p className="text-xs text-muted">
              {typeLabel(inst.type)}
              {inst.city ? ` · ${inst.city}` : ""} · school code <span className="font-mono font-semibold text-heading">{inst.code}</span>
            </p>
            {inst.status === "active" ? <Pill tone="emerald">Active</Pill> : <Pill tone="slate">Disabled</Pill>}
            {inst.is_test && <Pill tone="amber">Test</Pill>}
          </div>
        </div>
        <Segmented
          layoutId="manage-tab"
          value={tab}
          onChange={setTab}
          options={[
            { value: "details", label: "Details" },
            { value: "admins", label: "Admins" },
            { value: "pcs", label: `School PCs (${sites.length})` },
            { value: "messages", label: "Messages" },
            { value: "branding", label: "Branding" },
            { value: "status", label: inst.status === "active" ? "Disable / delete" : "Enable / delete" },
          ]}
        />
      </div>
      <div className="-mt-2 mb-5 flex justify-end">
        <OpenDashboard institutionId={inst.id} disabled={inst.status !== "active"} />
      </div>
      {tab === "details" && <DetailsTab inst={inst} reload={reload} />}
      {tab === "admins" && <AdminsTab inst={inst} />}
      {tab === "pcs" && <PcsTab inst={inst} sites={sites} reload={reload} />}
      {tab === "messages" && <MessagesTab inst={inst} reload={reload} />}
      {tab === "branding" && <BrandingTab inst={inst} reload={reload} />}
      {tab === "status" && <StatusTab inst={inst} reload={reload} onDeleted={onClose} />}
    </Modal>
  );
}

function DetailsTab({ inst, reload }: { inst: ApiInstitution; reload: () => Promise<void> }) {
  const toast = useToast();
  const [f, setF] = useState({
    name: inst.name,
    type: (inst.type === "school" ? "school" : "organisation") as InstitutionType,
    city: inst.city ?? "",
    address: inst.address ?? "",
    contact_person: inst.contact_person ?? "",
    phone: inst.phone ?? "",
    email: inst.email ?? "",
    is_test: !!inst.is_test,
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  async function save() {
    setBusy(true);
    setErr("");
    try {
      await api(`/platform/institutions/${inst.id}`, {
        method: "PATCH",
        body: {
          name: f.name.trim(), type: apiType(f.type), city: f.city.trim() || null, address: f.address.trim() || null,
          contact_person: f.contact_person.trim() || null, phone: f.phone.trim() || null, email: f.email.trim() || null,
          is_test: f.is_test,
        },
      });
      await reload();
      toast("Details saved");
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }
  return (
    <div className="space-y-4">
      <TypePicker value={f.type} onChange={(t) => setF((s) => ({ ...s, type: t }))} />
      <Field label="Name">
        <input className={fieldClass} value={f.name} onChange={set("name")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Town / city">
          <input className={fieldClass} value={f.city} onChange={set("city")} />
        </Field>
        <Field label="Address">
          <input className={fieldClass} value={f.address} onChange={set("address")} />
        </Field>
        <Field label="Contact person">
          <input className={fieldClass} value={f.contact_person} onChange={set("contact_person")} />
        </Field>
        <Field label="Contact phone" hint="Shown to parents and staff">
          <input className={fieldClass} value={f.phone} onChange={set("phone")} />
        </Field>
      </div>
      <Field label="Contact email">
        <input className={fieldClass} type="email" value={f.email} onChange={set("email")} />
      </Field>
      <Field label="Kind of account">
        <div className="grid gap-2 sm:grid-cols-2">
          {([
            [false, "Client", "A paying customer. We get an email if its PC is offline for more than a day."],
            [true, "Test", "A demo or trial. No offline emails."],
          ] as const).map(([value, label, hint]) => (
            <button
              key={label}
              type="button"
              onClick={() => setF((s) => ({ ...s, is_test: value }))}
              className={`rounded-xl border p-3 text-left transition ${
                f.is_test === value
                  ? "border-blue-600 bg-blue-50 ring-1 ring-blue-600 dark:border-blue-400 dark:bg-blue-950/40 dark:ring-blue-400"
                  : "border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600"
              }`}
            >
              <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">{label}</span>
              <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">{hint}</span>
            </button>
          ))}
        </div>
      </Field>
      {err && <p className="text-xs text-rose-600 dark:text-rose-400">{err}</p>}
      <div className="flex justify-end">
        <Button icon={Check} disabled={busy || f.name.trim().length < 2} onClick={save}>
          Save details
        </Button>
      </div>
    </div>
  );
}

type Admin = { id: string; name: string | null; email: string; status: "invited" | "active" | "disabled"; last_login_at: string | null; created_at: string; invite_expires_at: string | null };

function AdminsTab({ inst }: { inst: ApiInstitution }) {
  const toast = useToast();
  const { now } = useConsole();
  const [admins, setAdmins] = useState<Admin[] | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  type Link = { url: string; expires: string; who: string; mailed?: { ok: boolean; to: string; error?: string } | null };
  const [link, setLink] = useState<Link | null>(null);
  const [sendEmail, setSendEmail] = useState(true);
  const [resend, setResend] = useState<Admin | null>(null);
  const [err, setErr] = useState("");

  const load = async () => setAdmins(await api<Admin[]>(`/platform/institutions/${inst.id}/admins`));
  useEffect(() => {
    load().catch((e) => setErr(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inst.id]);
  async function run(fn: () => Promise<void>) {
    setErr("");
    try {
      await fn();
      await load();
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  const pill = (a: Admin) =>
    a.status === "active" ? <Pill tone="emerald">Active</Pill> : a.status === "invited" ? <Pill tone="sky">{a.invite_expires_at ? "Invited" : "Invite expired"}</Pill> : <Pill tone="slate">Disabled</Pill>;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        School admins sign in at diamondattendance.com with their email, their own password and an authenticator app. You send them a one-time link; nobody else ever sees their password.
      </p>
      {link && <InviteBox url={link.url} expires={link.expires} who={link.who} mailed={link.mailed} message="Your Diamond Attendance administrator account is ready. Open this link to set your password (it works once, for 7 days):" />}
      {admins?.length === 0 && <p className="rounded-xl bg-subtle/60 px-3 py-4 text-center text-sm text-muted">No admins yet.</p>}
      {admins?.map((a) => (
        <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-card-muted p-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-semibold text-heading">
              {a.name ?? a.email} {pill(a)}
            </p>
            <p className="font-mono text-[11px] text-muted">
              {a.email} · {a.last_login_at ? `last signed in ${ago(a.last_login_at, now.getTime())}` : "hasn't signed in yet"}
            </p>
          </div>
          <div className="flex gap-1.5">
            <Button size="sm" variant="secondary" icon={KeyRound} onClick={() => setResend(a)}>
              New link
            </Button>
            {a.status === "disabled" ? (
              <Button size="sm" variant="ghost" icon={Power} onClick={() => run(async () => { await api(`/platform/admins/${a.id}/enable`, { method: "POST", body: {} }); toast("Admin enabled"); })}>
                Enable
              </Button>
            ) : (
              <Button size="sm" variant="ghost" icon={Power} onClick={() => run(async () => { await api(`/platform/admins/${a.id}/disable`, { method: "POST", body: {} }); toast("Admin disabled", "warning"); })}>
                Disable
              </Button>
            )}
          </div>
        </div>
      ))}
      <div className="grid gap-2 rounded-xl border border-dashed border-line-strong p-3 sm:grid-cols-[1fr_1.3fr_auto]">
        <input className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" />
        <input className={fieldClass} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Their email (their sign-in)" />
        <Button
          icon={Plus}
          disabled={name.trim().length < 2 || !/\S+@\S+\.\S+/.test(email)}
          onClick={() =>
            run(async () => {
              const r = await api<{ invite_url: string; expires_at: string; emailed?: boolean; email_error?: string }>(`/platform/institutions/${inst.id}/admins`, {
                method: "POST",
                body: { name: name.trim(), email: email.trim(), send_email: sendEmail },
              });
              setLink({ url: r.invite_url, expires: r.expires_at, who: name.trim(), mailed: sendEmail ? { ok: !!r.emailed, to: email.trim(), error: r.email_error } : null });
              setName("");
              setEmail("");
            })
          }
        >
          Add admin
        </Button>
        <label className="flex items-center gap-2 text-xs text-body sm:col-span-3">
          <input type="checkbox" className="h-4 w-4 accent-[color:var(--brand-fg)]" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} />
          Email the invite link to them (it shows here too)
        </label>
      </div>
      {err && <p className="text-xs text-rose-600 dark:text-rose-400">{err === "admin_exists" ? "That email is already an admin here." : err}</p>}

      <Modal
        open={!!resend}
        onClose={() => setResend(null)}
        title="Send a new sign-in link?"
        icon={KeyRound}
        footer={
          <>
            <Button variant="ghost" onClick={() => setResend(null)}>
              Cancel
            </Button>
            <Button
              onClick={() =>
                run(async () => {
                  const r = await api<{ invite_url: string; expires_at: string; emailed?: boolean; email_error?: string }>(`/platform/admins/${resend!.id}/invite`, {
                    method: "POST",
                    body: { send_email: sendEmail },
                  });
                  setLink({ url: r.invite_url, expires: r.expires_at, who: resend!.name ?? resend!.email, mailed: sendEmail ? { ok: !!r.emailed, to: resend!.email, error: r.email_error } : null });
                  setResend(null);
                })
              }
            >
              Make a new link
            </Button>
          </>
        }
      >
        <p className="text-sm text-body">
          For an admin who forgot their password or lost their phone. Their current password and authenticator stop working straight away and they&apos;re signed out; the new link lets them set both again.
        </p>
        <label className="mt-3 flex items-center gap-2 text-xs text-body">
          <input type="checkbox" className="h-4 w-4 accent-[color:var(--brand-fg)]" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} />
          Email the new link to {resend?.email}
        </label>
      </Modal>
    </div>
  );
}

function CodeBox({ code, expires, label }: { code: string; expires: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
      <p className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
        <KeyRound className="h-4 w-4" /> Setup code for {label}
      </p>
      <div className="mt-2 flex items-center gap-3">
        <span className="font-mono text-2xl font-bold tracking-widest text-heading">{code}</span>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(code);
            setCopied(true);
          }}
          className="rounded-md p-1.5 text-muted hover:bg-white/60 hover:text-heading dark:hover:bg-white/10"
          aria-label="Copy code"
        >
          {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
        </button>
      </div>
      <p className="mt-2 text-xs text-amber-800 dark:text-amber-200/80">
        Type it into Setup.cmd on that PC. Works once, until {new Date(expires).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" })}. You can make a new one here if it runs out.
      </p>
    </div>
  );
}

function PcsTab({ inst, sites, reload }: { inst: ApiInstitution; sites: ApiSite[]; reload: () => Promise<void> }) {
  const toast = useToast();
  const { now } = useConsole();
  const [codes, setCodes] = useState<Record<string, { code: string; expires_at: string }>>({});
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState("");
  const [location, setLocation] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editLoc, setEditLoc] = useState({ label: "", location: "" });
  const [removing, setRemoving] = useState<ApiSite | null>(null);
  const [err, setErr] = useState("");

  async function run(fn: () => Promise<unknown>) {
    setErr("");
    try {
      await fn();
      await reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">Each school PC runs ZKTime and the DiamondAttendance agent. Say where it is, so anyone can find it later.</p>
      {sites.length === 0 && !adding && <p className="rounded-xl bg-subtle/60 px-3 py-4 text-center text-sm text-muted">No PC added yet.</p>}
      {sites.map((s) => {
        const h = HEALTH[s.health];
        return (
          <div key={s.id} className="rounded-xl border border-line bg-card-muted p-3">
            {editing === s.id ? (
              <div className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
                <input className={fieldClass} value={editLoc.label} onChange={(e) => setEditLoc((v) => ({ ...v, label: e.target.value }))} placeholder="Name" />
                <input className={fieldClass} value={editLoc.location} onChange={(e) => setEditLoc((v) => ({ ...v, location: e.target.value }))} placeholder="Where it is" />
                <Button
                  size="sm"
                  icon={Check}
                  onClick={() =>
                    run(async () => {
                      await api(`/platform/sites/${s.id}`, { method: "PATCH", body: { label: editLoc.label.trim(), location: editLoc.location.trim() || null } });
                      setEditing(null);
                      toast("PC updated");
                    })
                  }
                >
                  Save
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-semibold text-heading">
                    <Cpu className="h-4 w-4 text-faint" /> {s.label} <Pill tone={h.tone}>{h.label}</Pill>
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                    <MapPin className="h-3 w-3" /> {s.location || "Location not set"}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-faint">
                    {s.enrolled_at
                      ? `Set up ${ago(s.enrolled_at, now.getTime())} · last heard ${ago(s.last_seen_at, now.getTime())}${s.agent_version ? ` · agent v${s.agent_version}` : ""}${s.host ? ` on ${s.host}` : ""}`
                      : s.code_expires_at
                        ? `Waiting for Setup.cmd · code valid until ${new Date(s.code_expires_at).toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" })}`
                        : "The setup code expired. Make a new one."}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  {!s.enrolled_at && (
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={KeyRound}
                      onClick={() =>
                        run(async () => {
                          const c = await api<{ code: string; expires_at: string }>(`/platform/sites/${s.id}/code`, { method: "POST", body: {} });
                          setCodes((m) => ({ ...m, [s.id]: c }));
                        })
                      }
                    >
                      New code
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={Pencil}
                    onClick={() => {
                      setEditing(s.id);
                      setEditLoc({ label: s.label, location: s.location ?? "" });
                    }}
                  >
                    Edit
                  </Button>
                  <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setRemoving(s)}>
                    Remove
                  </Button>
                </div>
              </div>
            )}
            {s.enrolled_at && editing !== s.id && (
              <div className="mt-3">
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">Fingerprint scanners</p>
                <ScannerList
                  scanners={s.scanners}
                  now={now.getTime()}
                  rename={async (id, name) => {
                    await api(`/platform/scanners/${id}`, { method: "PATCH", body: { name } });
                    await reload();
                  }}
                />
              </div>
            )}
            {codes[s.id] && (
              <div className="mt-3">
                <CodeBox code={codes[s.id].code} expires={codes[s.id].expires_at} label={s.label} />
              </div>
            )}
          </div>
        );
      })}

      {adding ? (
        <div className="space-y-3 rounded-xl border border-dashed border-line-strong p-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name">
              <input className={fieldClass} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Admin office PC" />
            </Field>
            <Field label="Where it is">
              <input className={fieldClass} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Admin block, beside the main gate" />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              icon={Plus}
              disabled={label.trim().length < 2}
              onClick={() =>
                run(async () => {
                  const r = await api<{ code: string; expires_at: string; agent_id: string }>(`/platform/institutions/${inst.id}/sites`, {
                    method: "POST",
                    body: { label: label.trim(), location: location.trim() || undefined },
                  });
                  setCodes((m) => ({ ...m, [r.agent_id]: r }));
                  setAdding(false);
                  setLabel("");
                  setLocation("");
                })
              }
            >
              Add PC and make a code
            </Button>
          </div>
        </div>
      ) : (
        <Button size="sm" variant="secondary" icon={Plus} onClick={() => setAdding(true)}>
          Add a school PC
        </Button>
      )}
      {err && <p className="text-xs text-rose-600 dark:text-rose-400">{err}</p>}

      <Modal
        open={!!removing}
        onClose={() => setRemoving(null)}
        title="Remove this PC?"
        icon={Trash2}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRemoving(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() =>
                run(async () => {
                  await api(`/platform/sites/${removing!.id}`, { method: "DELETE", body: {} });
                  setRemoving(null);
                  toast("PC removed", "warning");
                })
              }
            >
              Remove PC
            </Button>
          </>
        }
      >
        <p className="text-sm text-body">
          {removing?.label} stops sending scans straight away: its key no longer works. Scans it already sent are kept. To use that PC again, add it as a new PC and run Setup.cmd with the new code.
        </p>
      </Modal>
    </div>
  );
}

type Usage = { month: string; sms: Record<string, number>; email: Record<string, number>; sms_billable: number; email_billable: number };

/** Whether this school's parents get SMS and email, the SMS sender name, and this month's messages (for invoicing). */
function MessagesTab({ inst, reload }: { inst: ApiInstitution; reload: () => Promise<void> }) {
  const toast = useToast();
  const [sms, setSms] = useState(inst.sms_enabled);
  const [sender, setSender] = useState(inst.sms_sender_id ?? "");
  const [cap, setCap] = useState(inst.sms_monthly_cap?.toString() ?? "");
  const [email, setEmail] = useState(inst.email_enabled);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const month = new Date().toISOString().slice(0, 7);
  useEffect(() => {
    api<Usage>(`/platform/institutions/${inst.id}/usage?month=${month}`).then(setUsage).catch(() => setUsage(null));
  }, [inst.id, month]);
  const senderOk = /^[A-Za-z0-9]([A-Za-z0-9 ]*[A-Za-z0-9])?$/.test(sender.trim()) && sender.trim().length <= 11;
  async function save() {
    setErr("");
    if (sms && !senderOk) return setErr("SMS needs a sender ID: up to 11 letters, digits or spaces, exactly as approved by Arkesel.");
    setBusy(true);
    try {
      await api(`/platform/institutions/${inst.id}/features`, {
        method: "PATCH",
        body: { sms_enabled: sms, sms_sender_id: sender.trim() ? sender.trim() : null, sms_monthly_cap: cap.trim() ? Number(cap) : null, email_enabled: email },
      });
      await reload();
      toast("Message settings saved");
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }
  const count = (o: Record<string, number> | undefined, k: string) => o?.[k] ?? 0;
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <div className="space-y-4">
        <label className="flex items-start gap-3 rounded-xl border border-line p-3">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[color:var(--brand-fg)]" checked={sms} onChange={(e) => setSms(e.target.checked)} />
          <span>
            <span className="block text-sm font-semibold text-heading">SMS to parents</span>
            <span className="block text-xs text-muted">Costs you per message. The school still chooses which events to send in its own Settings.</span>
          </span>
        </label>
        <Field label="SMS sender ID" hint="What parents see as the sender. Up to 11 characters, typed exactly as approved on your Arkesel account (spaces included).">
          <input className={fieldClass + " font-mono"} maxLength={11} value={sender} onChange={(e) => setSender(e.target.value.replace(/[^A-Za-z0-9 ]/g, "").replace(/ {2,}/g, " ").replace(/^ /, ""))} placeholder="e.g. DiamondAtt" />
        </Field>
        <Field label="Monthly SMS limit (optional)" hint="Stops sending SMS for the rest of the month after this many. Leave empty for no limit.">
          <input className={fieldClass} inputMode="numeric" value={cap} onChange={(e) => setCap(e.target.value.replace(/\D/g, ""))} placeholder="No limit" />
        </Field>
        <label className="flex items-start gap-3 rounded-xl border border-line p-3">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[color:var(--brand-fg)]" checked={email} onChange={(e) => setEmail(e.target.checked)} />
          <span>
            <span className="block text-sm font-semibold text-heading">Email to parents</span>
            <span className="block text-xs text-muted">Free to send. On for every school unless you turn it off.</span>
          </span>
        </label>
        {err && <p className="text-xs text-rose-600 dark:text-rose-400">{err}</p>}
        <Button icon={Check} disabled={busy} onClick={save}>
          Save message settings
        </Button>
      </div>
      <div className="rounded-2xl border border-line bg-card-muted p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-heading">
          <MessageSquareText className="h-4 w-4 text-[color:var(--brand-fg)]" /> This month
        </p>
        {!usage ? (
          <p className="mt-3 text-sm text-muted">Loading…</p>
        ) : (
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-card p-3 ring-1 ring-line">
              <dt className="text-xs text-muted">SMS sent</dt>
              <dd className="font-mono text-2xl font-bold text-heading">{usage.sms_billable}</dd>
              <dd className="text-[11px] text-muted">{count(usage.sms, "failed")} failed · {count(usage.sms, "skipped")} not sent</dd>
            </div>
            <div className="rounded-xl bg-card p-3 ring-1 ring-line">
              <dt className="text-xs text-muted">Emails sent</dt>
              <dd className="font-mono text-2xl font-bold text-heading">{usage.email_billable}</dd>
              <dd className="text-[11px] text-muted">{count(usage.email, "failed")} failed · {count(usage.email, "skipped")} not sent</dd>
            </div>
          </dl>
        )}
        <p className="mt-3 text-[11px] text-muted">&ldquo;Not sent&rdquo; covers parents with SMS or email switched off, a missing sender ID, or the monthly limit.</p>
      </div>
    </div>
  );
}

function BrandingTab({ inst, reload }: { inst: ApiInstitution; reload: () => Promise<void> }) {
  const toast = useToast();
  const m = markOf(inst);
  const [primary, setPrimary] = useState(m.brand.primary);
  const [secondary, setSecondary] = useState(m.brand.secondary);
  const [logo, setLogo] = useState<string | undefined>(m.logo);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    setErr("");
    if (logo && logo.length > MAX_LOGO_BYTES) return setErr("That logo is too large. Use an image under about 200 KB.");
    setBusy(true);
    try {
      await api(`/platform/institutions/${inst.id}/branding`, { method: "PATCH", body: { primary_color: primary, secondary_color: secondary, logo_url: logo ?? null } });
      await reload();
      toast("Branding saved");
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div className="space-y-4">
        <LogoField logo={logo} onChange={setLogo} />
        <ColorField label="Primary colour" value={primary} onChange={setPrimary} />
        <ColorField label="Accent colour" value={secondary} onChange={setSecondary} />
        {err && <p className="text-xs text-rose-600 dark:text-rose-400">{err}</p>}
        <Button icon={Check} disabled={busy} onClick={save}>
          Save branding
        </Button>
      </div>
      <BrandPreview name={inst.name} type={m.type} initials={m.initials} logo={logo} primary={primary} secondary={secondary} />
    </div>
  );
}

function StatusTab({ inst, reload, onDeleted }: { inst: ApiInstitution; reload: () => Promise<void>; onDeleted: () => void }) {
  const toast = useToast();
  const [reason, setReason] = useState("");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [removed, setRemoved] = useState<Record<string, number> | null>(null);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setErr("");
    try {
      await fn();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }

  if (removed) {
    return (
      <div className="space-y-3 text-sm">
        <p className="font-semibold text-heading">{inst.name} and all its data were deleted.</p>
        <ul className="font-mono text-xs text-muted">
          {Object.entries(removed).map(([t, n]) => (
            <li key={t}>
              {t}: {n}
            </li>
          ))}
        </ul>
        <Button
          onClick={() => {
            onDeleted();
            void reload();
          }}
        >
          Close
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {inst.status === "active" ? (
        <section className="space-y-3">
          <h3 className="flex items-center gap-2 font-semibold text-heading">
            <Power className="h-4 w-4" /> Disable (put on hold)
          </h3>
          <p className="text-sm text-body">
            Everything is kept. While disabled: it disappears from the sign-in page, nobody there can sign in, no parent messages go out, and its PC&apos;s scans are held on the PC until you enable it again.
          </p>
          <Field label="Reason (only you see this)">
            <input className={fieldClass} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Subscription paused until January" />
          </Field>
          <Button
            variant="danger"
            icon={Power}
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api(`/platform/institutions/${inst.id}/disable`, { method: "POST", body: { reason: reason.trim() || undefined } });
                await reload();
                toast(`${inst.name} disabled`, "warning");
              })
            }
          >
            Disable {inst.name}
          </Button>
        </section>
      ) : (
        <section className="space-y-3">
          <h3 className="flex items-center gap-2 font-semibold text-heading">
            <Power className="h-4 w-4" /> Enable again
          </h3>
          <p className="text-sm text-body">It returns to the sign-in page, logins work again, and its PC sends the scans it held. Scans older than 15 minutes don&apos;t text parents.</p>
          <Button
            icon={Power}
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api(`/platform/institutions/${inst.id}/enable`, { method: "POST", body: {} });
                await reload();
                toast(`${inst.name} enabled`);
              })
            }
          >
            Enable {inst.name}
          </Button>
        </section>
      )}

      <section className="space-y-3 rounded-2xl border border-rose-300 bg-rose-50/60 p-4 dark:border-rose-500/30 dark:bg-rose-500/5">
        <h3 className="flex items-center gap-2 font-semibold text-rose-700 dark:text-rose-300">
          <AlertTriangle className="h-4 w-4" /> Delete for good
        </h3>
        <p className="text-sm text-body">
          Removes the institution and everything that belongs to it from DiamondAttendance: people, parents, scans, attendance, messages, school PCs, logins and settings. This cannot be undone. The school&apos;s own ZKTime is not touched.
        </p>
        {inst.status === "active" ? (
          <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">Disable it first.</p>
        ) : (
          <>
            <Field label={`Type its name to confirm: ${inst.name}`}>
              <input className={fieldClass} value={typed} onChange={(e) => setTyped(e.target.value)} />
            </Field>
            <Button
              variant="danger"
              icon={Trash2}
              disabled={busy || typed.trim().toLowerCase() !== inst.name.trim().toLowerCase()}
              onClick={() =>
                run(async () => {
                  const r = await api<{ removed: Record<string, number> }>(`/platform/institutions/${inst.id}`, { method: "DELETE", body: { confirm: typed } });
                  setRemoved(r.removed); // the list is refreshed when this window closes
                })
              }
            >
              Delete {inst.name} and all its data
            </Button>
          </>
        )}
      </section>
      {err && <p className="text-xs text-rose-600 dark:text-rose-400">{err}</p>}
    </div>
  );
}

function TypePicker({ value, onChange }: { value: InstitutionType; onChange: (t: InstitutionType) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {(
        [
          ["school", "School", GraduationCap, "Students, parents and staff"],
          ["organisation", "Organisation", Briefcase, "Staff only"],
        ] as const
      ).map(([v, l, I, d]) => (
        <button key={v} type="button" onClick={() => onChange(v)} className={cn("flex items-start gap-3 rounded-xl border p-3 text-left transition-colors", value === v ? "border-[color:var(--brand-fg)] bg-[color:var(--brand-fg)]/5 ring-2 ring-[color:var(--brand-fg)]/20" : "border-line hover:bg-subtle")}>
          <I className="mt-0.5 h-5 w-5 text-[color:var(--brand-fg)]" />
          <span>
            <span className="block text-sm font-semibold text-heading">{l}</span>
            <span className="text-xs text-muted">{d}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

/* ───────────────────────── Branding preview ───────────────────────── */

function BrandPreview({ name, type, initials, logo, primary, secondary }: { name: string; type: InstitutionType; initials: string; logo?: string; primary: string; secondary: string }) {
  const inst: Institution = { id: "preview", name: name || "Institution name", location: "", type, initials: initials || "??", logo, brand: { primary, secondary }, contact: { phone: "", email: "" }, active: true };
  return (
    <div className="overflow-hidden rounded-2xl border border-line" data-brand style={{ ["--brand" as string]: primary }}>
      <div className="relative flex items-center gap-3 overflow-hidden p-4 text-white" style={{ background: `linear-gradient(135deg, ${primary}, color-mix(in oklab, ${primary} 70%, ${secondary}))` }}>
        <motion.span aria-hidden className="absolute -right-10 -top-10 h-32 w-32 rounded-full blur-2xl" style={{ background: secondary, opacity: 0.4 }} animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 6, repeat: Infinity }} />
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" className="relative h-10 w-10 rounded-xl bg-white object-contain p-0.5" />
        ) : (
          <InstitutionMark inst={inst} size={40} className="relative ring-2 ring-white/30" />
        )}
        <div className="relative min-w-0">
          <p className="truncate font-display font-bold">{inst.name}</p>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/75">{type === "school" ? "Parent portal" : "Employee portal"}</p>
        </div>
      </div>
      <div className="space-y-2 bg-surface p-4">
        <div className="flex items-center justify-between rounded-xl bg-card p-3 ring-1 ring-line">
          <span className="text-xs font-semibold text-heading">Checked in</span>
          <span className="font-mono text-xs font-bold text-[color:var(--brand-fg)]">7:42 AM</span>
        </div>
        <div className="rounded-xl py-2 text-center text-xs font-semibold text-white" style={{ background: "var(--brand-strong)" }}>
          Sign in
        </div>
        <p className="text-center font-mono text-[9.5px] text-faint">Powered by DiamondAttendance</p>
      </div>
    </div>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <div className="flex items-center gap-2">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-line bg-card p-1" />
        <input className={cn(fieldClass, "font-mono")} value={value} onChange={(e) => onChange(e.target.value)} />
      </div>
    </Field>
  );
}

function LogoField({ logo, onChange }: { logo?: string; onChange: (v?: string) => void }) {
  return (
    <Field label="Logo" hint="PNG or JPG, square works best">
      <div className="flex items-center gap-3">
        <label className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-line-strong bg-card-muted text-faint hover:text-heading">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logo ? <img src={logo} alt="" className="h-full w-full object-contain" /> : <ImagePlus className="h-5 w-5" />}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const r = new FileReader();
              r.onload = () => onChange(String(r.result));
              r.readAsDataURL(f);
            }}
          />
        </label>
        {logo ? (
          <Button size="sm" variant="ghost" icon={Trash2} onClick={() => onChange(undefined)}>
            Remove
          </Button>
        ) : (
          <span className="text-xs text-muted">No logo, so initials are shown</span>
        )}
      </div>
    </Field>
  );
}

/* ───────────────────────── Onboarding wizard ───────────────────────── */

const STEPS = ["Details", "Branding", "School PCs"] as const;

function OnboardWizard({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const blank = {
    name: "",
    slug: "",
    slugEdited: false,
    type: "school" as InstitutionType,
    city: "",
    contact_person: "",
    phone: "",
    email: "",
    primary: "#1642a8",
    secondary: "#06b6d4",
    logo: undefined as string | undefined,
    pcs: [{ label: "Admin office PC", location: "" }],
  };
  const [step, setStep] = useState(0);
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<{ name: string; codes: { label: string; code: string; expires_at: string }[] } | null>(null);

  const initials = useMemo(
    () =>
      f.name
        .split(/\s+/)
        .filter((w) => w && !/^(of|the|and|&)$/i.test(w))
        .map((w) => w[0])
        .join("")
        .slice(0, 3)
        .toUpperCase(),
    [f.name],
  );
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const slug = f.slugEdited ? f.slug : slugify(f.name);

  const valid = [
    f.name.trim().length > 2 && /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(slug) && f.city.trim() && (!f.email.trim() || /\S+@\S+\.\S+/.test(f.email)),
    /^#[0-9a-f]{6}$/i.test(f.primary) && /^#[0-9a-f]{6}$/i.test(f.secondary) && (!f.logo || f.logo.length <= MAX_LOGO_BYTES),
    f.pcs.length > 0 && f.pcs.every((p) => p.label.trim().length >= 2),
  ][step];

  function close() {
    onClose();
    setTimeout(() => {
      setStep(0);
      setF(blank);
      setDone(null);
      setErr("");
    }, 300);
  }

  async function create() {
    setBusy(true);
    setErr("");
    try {
      const inst = await api<{ id: string }>("/platform/institutions", {
        method: "POST",
        body: {
          name: f.name.trim(), slug, type: apiType(f.type), city: f.city.trim() || undefined,
          contact_person: f.contact_person.trim() || undefined, phone: f.phone.trim() || undefined, email: f.email.trim() || undefined,
        },
      });
      await api(`/platform/institutions/${inst.id}/branding`, { method: "PATCH", body: { primary_color: f.primary, secondary_color: f.secondary, ...(f.logo ? { logo_url: f.logo } : {}) } });
      const codes = [];
      for (const p of f.pcs) {
        const r = await api<{ code: string; expires_at: string }>(`/platform/institutions/${inst.id}/sites`, {
          method: "POST",
          body: { label: p.label.trim(), location: p.location.trim() || undefined },
        });
        codes.push({ label: p.label.trim(), code: r.code, expires_at: r.expires_at });
      }
      setDone({ name: f.name.trim(), codes });
      onDone();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <Modal
      open={open}
      wide
      onClose={close}
      title={done ? "Institution onboarded" : "Onboard an institution"}
      icon={Building2}
      footer={
        done ? (
          <Button onClick={close}>Done</Button>
        ) : (
          <>
            {step > 0 && (
              <Button variant="ghost" icon={ArrowLeft} onClick={() => setStep((s) => s - 1)}>
                Back
              </Button>
            )}
            {step < STEPS.length - 1 ? (
              <Button disabled={!valid} onClick={() => setStep((s) => s + 1)}>
                Next <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button disabled={!valid || busy} icon={Check} onClick={create}>
                {busy ? "Creating…" : "Create institution"}
              </Button>
            )}
          </>
        )
      }
    >
      {!done && (
        <ol className="mb-6 flex items-center gap-2">
          {STEPS.map((s, i) => (
            <li key={s} className="flex flex-1 items-center gap-2">
              <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition-colors", i < step ? "bg-emerald-500 text-white" : i === step ? "text-white" : "bg-subtle text-muted")} style={i === step ? { background: "var(--brand-strong)" } : undefined}>
                {i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span className={cn("hidden text-xs font-semibold sm:block", i === step ? "text-heading" : "text-muted")}>{s}</span>
              {i < STEPS.length - 1 && <span className={cn("h-px flex-1", i < step ? "bg-emerald-500" : "bg-line")} />}
            </li>
          ))}
        </ol>
      )}

      <AnimatePresence mode="wait">
        <motion.div key={done ? "done" : step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.18 }}>
          {done ? (
            <div className="space-y-4">
              <p className="text-sm text-body">
                <strong className="text-heading">{done.name}</strong> is on DiamondAttendance. Next, on each school PC: copy the DiamondAttendance-Setup folder over, double-click <span className="font-mono">Setup.cmd</span>, and type its code when asked.
              </p>
              {done.codes.map((c) => (
                <CodeBox key={c.code} code={c.code} expires={c.expires_at} label={c.label} />
              ))}
              <p className="text-xs text-muted">Each PC appears under School PCs as soon as it is set up. School admin sign-ins come in the next release.</p>
            </div>
          ) : step === 0 ? (
            <div className="space-y-4">
              <TypePicker value={f.type} onChange={(t) => set("type", t)} />
              <Field label="Name">
                <input className={fieldClass} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder={f.type === "school" ? "e.g. Bright Future Academy" : "e.g. Kumasi Logistics Ltd"} />
              </Field>
              <Field label="Short name for links" hint="Lowercase letters, numbers and dashes. Can't be changed later.">
                <input
                  className={cn(fieldClass, "font-mono")}
                  value={slug}
                  onChange={(e) => setF((s) => ({ ...s, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""), slugEdited: true }))}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Town / city">
                  <input className={fieldClass} value={f.city} onChange={(e) => set("city", e.target.value)} placeholder="e.g. Kumasi" />
                </Field>
                <Field label="Contact person">
                  <input className={fieldClass} value={f.contact_person} onChange={(e) => set("contact_person", e.target.value)} placeholder="e.g. Ama Mensah" />
                </Field>
                <Field label="Contact phone" hint="Shown to parents and staff">
                  <input className={fieldClass} value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+233 24 000 0000" />
                </Field>
                <Field label="Contact email">
                  <input className={fieldClass} type="email" value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="office@school.com" />
                </Field>
              </div>
            </div>
          ) : step === 1 ? (
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-4">
                <LogoField logo={f.logo} onChange={(v) => set("logo", v)} />
                {f.logo && f.logo.length > MAX_LOGO_BYTES && <p className="text-xs text-rose-600">That logo is too large. Use an image under about 200 KB.</p>}
                <ColorField label="Primary colour" value={f.primary} onChange={(v) => set("primary", v)} />
                <ColorField label="Accent colour" value={f.secondary} onChange={(v) => set("secondary", v)} />
              </div>
              <BrandPreview name={f.name} type={f.type} initials={initials} logo={f.logo} primary={f.primary} secondary={f.secondary} />
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted">The PC (or PCs) where ZKTime runs and the scanner is connected. Say where each one is. You&apos;ll get a setup code for each.</p>
              {f.pcs.map((p, i) => (
                <div key={i} className="flex items-end gap-2">
                  <Cpu className="mb-3 h-4 w-4 shrink-0 text-faint" />
                  <Field label={i === 0 ? "Name" : ""}>
                    <input className={fieldClass} value={p.label} onChange={(e) => set("pcs", f.pcs.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                  </Field>
                  <Field label={i === 0 ? "Where it is" : ""}>
                    <input className={fieldClass} value={p.location} placeholder="e.g. Admin block, beside the main gate" onChange={(e) => set("pcs", f.pcs.map((x, j) => (j === i ? { ...x, location: e.target.value } : x)))} />
                  </Field>
                  <button type="button" disabled={f.pcs.length === 1} onClick={() => set("pcs", f.pcs.filter((_, j) => j !== i))} className="mb-1.5 rounded-lg p-2 text-faint hover:bg-subtle hover:text-rose-600 disabled:opacity-30" aria-label="Remove PC">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <Button size="sm" variant="secondary" icon={Plus} onClick={() => set("pcs", [...f.pcs, { label: "", location: "" }])}>
                Add another PC
              </Button>
              {err && <p className="text-xs text-rose-600 dark:text-rose-400">{err}</p>}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </Modal>
  );
}

