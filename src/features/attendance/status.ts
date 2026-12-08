/**
 * Attendance statuses as the API returns them.
 *  status:    the day as a whole: present | late | left_early | absent | no_school (left early wins over late)
 *  arrival:   early (before the start time) | on_time | late            (null with no check-in)
 *  departure: left_early | left_late | no_checkout | null (a normal time, or the day isn't over yet)
 */
export type DayStatus = "present" | "late" | "left_early" | "absent" | "no_school";
export type Arrival = "early" | "on_time" | "late";
export type Departure = "left_early" | "left_late" | "no_checkout";
export type PillStatus = DayStatus | Arrival | Departure;

export type DayRecord = {
  personId?: string;
  date: string;
  status: DayStatus;
  arrival?: Arrival | null;
  departure?: Departure | null;
  in?: string;
  out?: string;
  inGate?: string;
  outGate?: string;
  minutesLate: number;
};

/** The filter choices on attendance lists, and how each one is read from a row. */
export const FILTERS: { value: Exclude<PillStatus, "present" | "no_school">; label: string }[] = [
  { value: "early", label: "Early" },
  { value: "on_time", label: "On time" },
  { value: "late", label: "Late" },
  { value: "left_early", label: "Left early" },
  { value: "left_late", label: "Left late" },
  { value: "no_checkout", label: "No check-out" },
  { value: "absent", label: "Absent" },
];
export function matches(r: { status: DayStatus; arrival?: Arrival | null; departure?: Departure | null }, f: PillStatus | "all"): boolean {
  if (f === "all") return true;
  if (f === "early" || f === "on_time" || f === "late") return r.arrival === f;
  if (f === "left_early" || f === "left_late" || f === "no_checkout") return r.departure === f;
  return r.status === f;
}

const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

/** Totals over a run of days (school days only). */
export function tally(records: DayRecord[]) {
  const t = { present: 0, late: 0, absent: 0, leftEarly: 0, early: 0, onTime: 0, leftLate: 0, noCheckout: 0, days: 0, minutes: 0 };
  for (const r of records) {
    if (r.status === "no_school") continue;
    t.days++;
    if (r.status === "present") t.present++;
    if (r.status === "absent") t.absent++;
    if (r.arrival === "late") t.late++;
    if (r.arrival === "early") t.early++;
    if (r.arrival === "on_time") t.onTime++;
    if (r.departure === "left_early") t.leftEarly++;
    if (r.departure === "left_late") t.leftLate++;
    if (r.departure === "no_checkout") t.noCheckout++;
    if (r.in && r.out) t.minutes += toMinutes(r.out) - toMinutes(r.in);
  }
  const attended = t.days - t.absent;
  return { ...t, attended, rate: t.days ? Math.round((attended / t.days) * 1000) / 10 : 0 };
}
