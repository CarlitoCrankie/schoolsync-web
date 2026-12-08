"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Check, Download, FileSpreadsheet, Upload } from "lucide-react";
import { Button, EmptyState, PageHeader, Panel, PanelHeader, Pill, fieldClass, useToast } from "@/components/app/ui";
import { useAdmin } from "@/features/admin/AdminContext";
import { api } from "@/features/school/api";
import { readSheet } from "@/lib/sheet";
import { cn } from "@/lib/utils";
import Link from "next/link";

type Target =
  | "" | "badge" | "code" | "name" | "first_name" | "last_name" | "type" | "class" | "title"
  | "parent_name" | "parent_phone" | "parent_email" | "relationship" | "parent2_name" | "parent2_phone" | "parent2_email" | "relationship2";
const TARGETS: { value: Target; label: string; guess: RegExp }[] = [
  { value: "", label: "Ignore this column", guess: /^$/ },
  { value: "badge", label: "Scanner badge number", guess: /^(badge|badge ?(no|number)|serial ?(no|number)?|s\/?n|no\.?|user ?id|enroll(ment)? ?(no|number)?)$/i },
  { value: "code", label: "Student / staff ID", guess: /^(student ?id|staff ?id|admission ?(no|number)|id ?(no|number)?|code)$/i },
  { value: "name", label: "Full name", guess: /^(full ?name|name|student ?name|pupil|child)$/i },
  { value: "first_name", label: "First name", guess: /^(first ?name|given ?names?|other ?names?)$/i },
  { value: "last_name", label: "Surname", guess: /^(last ?name|surname|family ?name)$/i },
  { value: "type", label: "Student or staff", guess: /^(type|category)$/i },
  { value: "class", label: "Class", guess: /^(class|grade|form|level|stream)$/i },
  { value: "title", label: "Staff role", guess: /^(role|title|position|job)$/i },
  { value: "parent_name", label: "Parent 1 name", guess: /^(parent|guardian|(parent|guardian) ?1? ?name|father|mother)$/i },
  { value: "parent_phone", label: "Parent 1 phone", guess: /^(?!.*\b2\b).*(phone|mobile|tel|contact)/i },
  { value: "parent_email", label: "Parent 1 email", guess: /^(?!.*\b2\b).*(e-?mail)/i },
  { value: "relationship", label: "Parent 1 relationship", guess: /^((parent|guardian) ?1 ?)?(relationship|relation)$/i },
  { value: "parent2_name", label: "Parent 2 name", guess: /^(parent|guardian) ?2 ?name$/i },
  { value: "parent2_phone", label: "Parent 2 phone", guess: /^(parent|guardian) ?2 .*(phone|mobile|tel)/i },
  { value: "parent2_email", label: "Parent 2 email", guess: /^(parent|guardian) ?2 .*e-?mail/i },
  { value: "relationship2", label: "Parent 2 relationship", guess: /^(parent|guardian) ?2 ?(relationship|relation)$/i },
];
type Result = {
  updated: number; unchanged: number; not_found: number; errors: number; dry_run?: boolean;
  results: { row: number; status: "updated" | "unchanged" | "not_found" | "error"; person?: string; changes?: string[]; message?: string }[];
};

export default function ImportPage() {
  const { refresh } = useAdmin();
  const toast = useToast();
  const [file, setFile] = useState("");
  const [rows, setRows] = useState<string[][] | null>(null);
  const [headerRow, setHeaderRow] = useState(0);
  const [map, setMap] = useState<Target[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function pick(f: File) {
    setErr("");
    setResult(null);
    try {
      const all = await readSheet(f);
      if (!all.length) throw new Error("That file is empty.");
      // the header is the first row (of the first 10) that has a name-like column
      let h = all.slice(0, 10).findIndex((r) => r.some((c) => /name|surname/i.test(c)));
      if (h < 0) h = 0;
      setFile(f.name);
      setRows(all);
      setHeaderRow(h);
      const used = new Set<Target>();
      setMap(
        all[h].map((c) => {
          const t = TARGETS.find((x) => x.value && !used.has(x.value) && x.guess.test(c.trim()))?.value ?? "";
          if (t) used.add(t);
          return t;
        }),
      );
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  const body = useMemo(() => {
    if (!rows) return [];
    return rows.slice(headerRow + 1).map((r) => {
      const o: Record<string, string> = {};
      map.forEach((t, i) => {
        if (t && r[i]) o[t] = r[i];
      });
      if (o.type) o.type = /staff|teacher|employee/i.test(o.type) ? "staff" : "student";
      return o;
    }).filter((o) => Object.keys(o).length);
  }, [rows, headerRow, map]);
  const canMatch = map.includes("badge") || map.includes("code") || map.includes("name") || (map.includes("first_name") && map.includes("last_name"));

  async function send(dryRun: boolean) {
    setBusy(true);
    setErr("");
    try {
      const r = await api<Result>("/school/people/import", { method: "POST", body: { rows: body, dry_run: dryRun } });
      setResult(r);
      if (!dryRun) {
        toast(`${r.updated} people updated`);
        await refresh();
      }
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <div>
      <PageHeader
        eyebrow="Import"
        title="Import details"
        sub="Fill in or correct classes, names and parent contacts for many people at once from Excel or CSV. People themselves come from the scanner; this only changes their details."
        actions={
          <Link href="/admin/people">
            <Button variant="secondary" icon={Download}>
              Export from People
            </Button>
          </Link>
        }
      />
      <p className="mb-4 max-w-3xl text-sm text-muted">
        Easiest: on the People page, tick the people you want (or none for everyone), press <strong className="text-heading">Export</strong>, fix or fill in the
        sheet in Excel, and upload it here. Export a fresh copy each time: an old file can undo changes made since.
      </p>

      <Panel className="mb-6">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 px-6 py-10 text-center hover:bg-subtle/40">
          <FileSpreadsheet className="h-8 w-8 text-[color:var(--brand-fg)]" />
          <span className="font-semibold text-heading">{file || "Choose an Excel or CSV file"}</span>
          <span className="text-xs text-muted">Rows are matched to people by badge number, then student/staff ID, then exact name. Blank cells change nothing. Nothing is saved until you press Save.</span>
          <input type="file" accept=".xlsx,.csv,text/csv" className="sr-only" onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])} />
        </label>
      </Panel>
      {err && <p className="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{err}</p>}

      {rows && (
        <Panel className="mb-6">
          <PanelHeader title="Match the columns" sub={`${body.length} rows. Check what each column holds.`} />
          <div className="overflow-x-auto p-4">
            <table className="text-xs">
              <thead>
                <tr>
                  {rows[headerRow].map((h, i) => (
                    <th key={i} className="min-w-[150px] px-2 pb-2 text-left align-bottom">
                      <p className="mb-1 truncate font-semibold text-heading">{h || `Column ${i + 1}`}</p>
                      <select
                        className={cn(fieldClass, "py-1.5 text-xs")}
                        value={map[i] ?? ""}
                        onChange={(e) => {
                          setResult(null);
                          setMap((m) => m.map((x, j) => (j === i ? (e.target.value as Target) : x)));
                        }}
                      >
                        {TARGETS.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="text-muted">
                {rows.slice(headerRow + 1, headerRow + 4).map((r, i) => (
                  <tr key={i}>
                    {rows[headerRow].map((_, j) => (
                      <td key={j} className="truncate px-2 py-1 font-mono">
                        {r[j] ?? ""}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-4">
            <p className="text-xs text-muted">{canMatch ? "Preview first: it shows who each row matches." : "Pick which column holds the badge number, ID or name, so rows can be matched."}</p>
            <div className="flex gap-2">
              <Button variant="secondary" disabled={busy || !canMatch} onClick={() => send(true)}>
                Preview
              </Button>
              <Button icon={Upload} disabled={busy || !canMatch || !result?.dry_run || !result.updated} onClick={() => send(false)}>
                {result?.dry_run ? `Save ${result.updated} ${result.updated === 1 ? "change" : "changes"}` : "Save changes"}
              </Button>
            </div>
          </div>
        </Panel>
      )}

      {result && (
        <Panel>
          <PanelHeader
            title={result.dry_run ? "Preview: nothing saved yet" : "Saved"}
            sub={`${result.updated} ${result.dry_run ? "will change" : "changed"} · ${result.unchanged} unchanged · ${result.not_found} not matched · ${result.errors} with problems`}
            right={result.dry_run ? <Pill tone="sky">Preview</Pill> : <Pill tone="emerald">Done</Pill>}
          />
          {result.results.some((r) => r.status === "error" || r.status === "not_found") && (
            <ul className="divide-y divide-line border-b border-line text-sm">
              {result.results
                .filter((r) => r.status === "error" || r.status === "not_found")
                .map((r) => (
                  <li key={r.row} className="flex items-start gap-3 px-5 py-2.5">
                    <AlertTriangle className={cn("mt-0.5 h-4 w-4 shrink-0", r.status === "error" ? "text-rose-500" : "text-amber-500")} />
                    <span>
                      <span className="font-mono text-xs text-muted">Row {r.row + headerRow + 1}</span> {r.person && <strong className="text-heading">{r.person}: </strong>}
                      {r.message}
                    </span>
                  </li>
                ))}
            </ul>
          )}
          {result.updated === 0 ? (
            <EmptyState icon={Check} title={result.errors || result.not_found ? "Nothing else to change" : "Nothing to change"} body="Every matched row already has these details." />
          ) : (
            <ul className="max-h-[420px] divide-y divide-line overflow-y-auto text-sm">
              {result.results
                .filter((r) => r.status === "updated")
                .map((r) => (
                  <li key={r.row} className="flex items-start gap-3 px-5 py-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    <span className="min-w-0">
                      <span className="font-mono text-xs text-muted">Row {r.row + headerRow + 1}</span> <strong className="text-heading">{r.person}</strong>
                      <span className="block text-xs text-body">{r.changes?.join(" · ")}</span>
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </Panel>
      )}
    </div>
  );
}
