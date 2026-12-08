import type { Person } from "@/features/school/api";
import { download, writeXlsx } from "@/lib/sheet";

/**
 * The People export. Its columns are exactly what Import details reads back, so a school can export, correct or
 * complete the sheet in Excel, and upload it again. Badge and ID tell the import who each row is.
 */
export const EXPORT_COLUMNS: { header: string; width: number; value: (p: Person) => string }[] = [
  { header: "Badge", width: 8, value: (p) => p.badge ?? "" },
  { header: "ID", width: 13, value: (p) => p.unique_code },
  { header: "First name", width: 18, value: (p) => p.first_name },
  { header: "Surname", width: 18, value: (p) => p.last_name },
  { header: "Type", width: 9, value: (p) => (p.person_type === "staff" ? "Staff" : "Student") },
  { header: "Class", width: 11, value: (p) => p.grade_class ?? "" },
  { header: "Role", width: 16, value: (p) => p.title ?? "" },
  ...[0, 1].flatMap((n) => [
    { header: `Parent ${n + 1} name`, width: 20, value: (p: Person) => p.guardians[n]?.name ?? "" },
    { header: `Parent ${n + 1} phone`, width: 16, value: (p: Person) => p.guardians[n]?.phone ?? "" },
    { header: `Parent ${n + 1} email`, width: 26, value: (p: Person) => p.guardians[n]?.email ?? "" },
    { header: `Parent ${n + 1} relationship`, width: 12, value: (p: Person) => p.guardians[n]?.relationship ?? "" },
  ]),
];

const HOW_TO = [
  ["How to use this sheet"],
  [""],
  ["1. Fix or fill in anything on the People sheet: names, class, role, parents' names, phone numbers and emails."],
  ["2. Don't change the Badge column: it tells DiamondAttendance who each row is."],
  ["3. A blank cell changes nothing. To remove a parent, use the Edit button on the People page instead."],
  ["4. Parent 1 and Parent 2 are each child's first and second parent. Changing a parent's number on one row updates that parent for all their children."],
  ["5. Save the file, then upload it in DiamondAttendance under Import details. You'll see every change before anything is saved."],
  [""],
  ["Export a fresh copy each time you want to make changes: an old file can undo changes made since."],
  ["Phone numbers: 024 123 4567 or +233 24 123 4567 both work."],
];

/** Downloads the given people as an Excel file named after the school and today's date. */
export function exportPeople(people: Person[], schoolName: string, todayKey: string) {
  const rows = [EXPORT_COLUMNS.map((c) => c.header), ...people.map((p) => EXPORT_COLUMNS.map((c) => c.value(p)))];
  const blob = writeXlsx([
    { name: "People", rows, widths: EXPORT_COLUMNS.map((c) => c.width), header: true },
    { name: "How to use", rows: HOW_TO, widths: [120] },
  ]);
  const slug = schoolName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "people";
  download(blob, `${slug}-people-${todayKey}.xlsx`);
}
