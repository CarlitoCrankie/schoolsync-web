"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Check, Download, FileSpreadsheet, Upload } from "lucide-react";
import { Button, EmptyState, PageHeader, Panel, PanelHeader, Pill, fieldClass, useToast } from "@/components/app/ui";
import { useAdmin } from "@/features/admin/AdminContext";
import { api } from "@/features/school/api";
import { readSheet } from "@/lib/sheet";
import { cn } from "@/lib/utils";

type Target = "" | "badge" | "code" | "name" | "first_name" | "last_name" | "type" | "class" | "title" | "parent_name" | "parent_phone" | "parent_email" | "relationship";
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
  { value: "parent_name", label: "Parent name", guess: /^(parent|guardian|parent ?name|guardian ?name|father|mother)$/i },
  { value: "parent_phone", label: "Parent phone", guess: /(phone|mobile|tel|contact)/i },
  { value: "parent_email", label: "Parent email", guess: /(e-?mail)/i },
  { value: "relationship", label: "Relationship", guess: /^(relationship|relation)$/i },
];
type Result = { updated: number; not_found: number; errors: number; dry_run?: boolean; results: { row: number; status: "updated" | "not_found" | "error"; person?: string; message?: string }[] };

const TEMPLATE = "Badge,Student ID,Name,Class,Parent name,Parent phone,Parent email,Relationship\n1,STU001,Ama Mensah,JHS 1A,Yaw Mensah,024 123 4567,yaw@example.com,Father\n";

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
        sub="Fill in classes and parent contacts for many people at once from Excel or CSV. People themselves come from the scanner; this only completes their details."
        actions={
          <a href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`} download="diamondattendance-details-template.csv">
            <Button variant="secondary" icon={Download}>
              Template
            </Button>
          </a>
        }
      />

      <Panel className="mb-6">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 px-6 py-10 text-center hover:bg-subtle/40">
          <FileSpreadsheet className="h-8 w-8 text-[color:var(--brand-fg)]" />
          <span className="font-semibold text-heading">{file || "Choose an Excel or CSV file"}</span>
          <span className="text-xs text-muted">Rows are matched to people by badge number, then student/staff ID, then exact name. Nothing is saved until you press Save.</span>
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
              <Button icon={Upload} disabled={busy || !canMatch || !result?.dry_run} onClick={() => send(false)}>
                Save {result?.dry_run ? result.updated : ""} changes
              </Button>
            </div>
          </div>
        </Panel>
      )}

      {result && (
        <Panel>
          <PanelHeader
            title={result.dry_run ? "Preview: nothing saved yet" : "Saved"}
            sub={`${result.updated} ${result.dry_run ? "will be updated" : "updated"} · ${result.not_found} not matched · ${result.errors} with problems`}
            right={result.dry_run ? <Pill tone="sky">Preview</Pill> : <Pill tone="emerald">Done</Pill>}
          />
          {result.results.filter((r) => r.status !== "updated").length === 0 ? (
            <EmptyState icon={Check} title="Every row matched someone" />
          ) : (
            <ul className="max-h-[360px] divide-y divide-line overflow-y-auto text-sm">
              {result.results
                .filter((r) => r.status !== "updated")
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
        </Panel>
      )}
    </div>
  );
}
