"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Briefcase, Fingerprint, IdCard, Info, Lock } from "lucide-react";
import { Avatar, Button, Panel, PanelHeader, Pill, fieldClass, useToast } from "@/components/app/ui";
import { usePortal } from "@/features/portal/PortalContext";
import { api } from "@/features/school/api";

export default function StaffProfile() {
  const { inst, person } = usePortal();
  const school = inst.type === "school";
  const rows = [
    { icon: IdCard, label: school ? "Staff ID" : "Employee ID", value: person.code, mono: true },
    { icon: Briefcase, label: "Role", value: person.title ?? "—" },
  ];

  return (
    <div className="space-y-5 pt-1">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center gap-2 pt-2 text-center">
        <Avatar initials={person.initials} size={72} />
        <h1 className="font-display text-xl font-bold text-heading">{person.name}</h1>
        <div className="flex flex-wrap justify-center gap-1.5">
          {person.title && <Pill tone="brand">{person.title}</Pill>}
          {person.enrolled ? (
            <Pill tone="emerald">
              <Fingerprint className="h-3 w-3" /> Registered on scanner
            </Pill>
          ) : (
            <Pill tone="amber">
              <Fingerprint className="h-3 w-3" /> Not registered on scanner
            </Pill>
          )}
        </div>
      </motion.div>

      <Panel>
        <PanelHeader title="My details" sub={inst.name} />
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.label} className="flex items-center gap-3 px-5 py-3.5">
              <r.icon className="h-4 w-4 shrink-0 text-faint" />
              <span className="flex-1 text-sm text-muted">{r.label}</span>
              <span className={`truncate text-sm font-medium text-heading ${r.mono ? "font-mono" : ""}`}>{r.value}</span>
            </li>
          ))}
        </ul>
        <p className="flex items-start gap-2 border-t border-line bg-card-muted px-5 py-3 text-xs text-muted">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Something wrong? Ask your admin{inst.contact.phone ? ` at ${inst.contact.phone}` : ""} to update it.
        </p>
      </Panel>

      <ChangePassword />
    </div>
  );
}

function ChangePassword() {
  const toast = useToast();
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const ok = cur && next.length >= 12 && next === again;
  return (
    <Panel>
      <PanelHeader title="Change my password" right={<Lock className="h-4 w-4 text-faint" />} />
      <div className="space-y-3 p-5">
        <input type="password" autoComplete="current-password" className={fieldClass} value={cur} onChange={(e) => setCur(e.target.value)} placeholder="Current password" />
        <input type="password" autoComplete="new-password" className={fieldClass} value={next} onChange={(e) => setNext(e.target.value)} placeholder="New password (at least 12 characters)" />
        <input type="password" autoComplete="new-password" className={fieldClass} value={again} onChange={(e) => setAgain(e.target.value)} placeholder="New password again" />
        {(err || (again && next !== again)) && <p className="text-xs text-rose-600">{err || "The new passwords differ."}</p>}
        <Button
          icon={Lock}
          disabled={!ok || busy}
          onClick={async () => {
            setBusy(true);
            setErr("");
            try {
              await api("/staff/account/password", { method: "POST", body: { current: cur, next } });
              setCur("");
              setNext("");
              setAgain("");
              toast("Password changed");
            } catch (e) {
              setErr((e as Error).message);
            }
            setBusy(false);
          }}
        >
          Change password
        </Button>
      </div>
    </Panel>
  );
}
