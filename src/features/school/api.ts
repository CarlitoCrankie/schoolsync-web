"use client";

import type { Institution } from "@/features/auth/data";
import type { Arrival, Departure, DayStatus } from "@/features/attendance/status";

/**
 * The school portal talks to the real API with the admin's session cookie (httpOnly, set by the API itself).
 * Changes carry X-Diamond-App, which browsers only send after the API's CORS check passes for our own sites.
 */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "https://api.diamondattendance.com").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public index?: number) {
    super(message);
  }
}

const MESSAGES: Record<string, string> = {
  invalid_credentials: "That email and password don't match an administrator account here.",
  code_required: "Enter the 6-digit code from your authenticator app.",
  locked: "Too many wrong attempts. Sign-in is paused for 15 minutes.",
  rate_limited: "Too many attempts from this network. Wait a minute and try again.",
  institution_disabled: "This school isn't using Diamond Attendance at the moment.",
  signed_out: "You were signed out. Please sign in again.",
  invite_invalid: "This invite link has expired or was already used. Ask Diamond Attendance for a new one.",
  code_mismatch: "That code didn't match. Check the app shows DiamondAttendance and try the newest code.",
  password_at_least_12_characters: "Your password needs at least 12 characters.",
  code_taken: "Another person already has that ID.",
  invalid_phone: "That phone number doesn't look right. Use e.g. 024 123 4567 or +233 24 123 4567.",
  invalid_email: "That email address doesn't look right.",
  contact_required: "Each parent needs a phone number or an email.",
  wrong_password: "Your current password is not right.",
  read_only_support: "View-only support visit: changes are switched off. Reopen from the console with \"Allow changes\" to edit.",
  not_for_support: "Support visits can't change passwords.",
};

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method: init.method ?? "GET",
      credentials: "include",
      cache: "no-store",
      headers: { "Content-Type": "application/json", "X-Diamond-App": "1" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError(0, "network", "Can't reach Diamond Attendance. Check your internet connection.");
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const d = (data ?? {}) as { error?: string; index?: number; issues?: { path?: string; message?: string }[]; message?: string | string[] };
    const code = d.error ?? String(res.status);
    const detail = d.issues?.map((i) => `${i.path ? `${i.path}: ` : ""}${i.message}`).join("; ") ?? (Array.isArray(d.message) ? d.message.join("; ") : d.message);
    if (res.status === 401 && code === "signed_out" && typeof window !== "undefined" && /^\/(admin|parent|staff)(\/|$)/.test(location.pathname)) {
      location.href = "/login?reason=expired";
    }
    throw new ApiError(res.status, code, MESSAGES[code] ?? detail ?? `Something went wrong (${res.status}).`, d.index);
  }
  return data as T;
}

// ───────────── shapes ─────────────
export type PublicInstitution = { slug: string; code?: string; name: string; type: string; city: string | null; logo_url: string | null; primary_color: string | null; secondary_color: string | null; phone?: string | null; email?: string | null; status?: string };

export function toInstitution(i: PublicInstitution): Institution {
  const initials = i.name
    .split(/\s+/)
    .filter((w) => w && !/^(of|the|and|&)$/i.test(w))
    .map((w) => w[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
  return {
    id: i.slug, name: i.name, location: i.city ?? "", type: i.type === "school" ? "school" : "organisation", initials: initials || "?",
    logo: i.logo_url ?? undefined, brand: { primary: i.primary_color ?? "#1642a8", secondary: i.secondary_color ?? "#06b6d4" },
    contact: { phone: i.phone ?? "", email: i.email ?? "" }, active: (i.status ?? "active") === "active",
  };
}

export type SchoolUser = {
  id: string; email: string; name: string | null; role: "institution_admin";
  /** set when DiamondAttendance support opened this dashboard from the console */
  support?: { can_edit: boolean; expires_at: string } | null;
};
export type Me = { user: SchoolUser; institution: PublicInstitution & { id: string; timezone: string } };

export type Guardian = { id: string; name: string; phone: string | null; email: string | null; relationship: string; is_primary: boolean };
export type Person = {
  id: string; person_type: "student" | "staff"; first_name: string; last_name: string; unique_code: string; grade_class: string | null; title: string | null;
  status: "active" | "inactive" | "removed"; source: "admin" | "import" | "scanner"; created_at: string; removed_at: string | null; keep_on_scanner: boolean;
  badge: string | null; guardians: Guardian[]; missing: ("class" | "parent_contact" | "role")[];
  /** The parent's sign-in (students) or the staff member's own (staff), if one was made. */
  sign_in: { status: "invited" | "active" | "disabled"; last_login_at: string | null; login: string; password_set_at: string | null } | null;
};

export type Counts = Record<DayStatus | Arrival | Departure | "total", number>;
export type Rule = { start_time: string; late_after: string; end_time: string; early_exit_before: string; working_days: number[]; leave_late_grace_minutes: number };
export type DayRow = {
  id: string; person_type: "student" | "staff"; first_name: string; last_name: string; unique_code: string; grade_class: string | null; title: string | null;
  badge: string | null; parent_phone: string | null; status: DayStatus; arrival: Arrival | null; departure: Departure | null; first_in: string | null; last_out: string | null; minutes_late: number;
  /** how many times they scanned that day (every scan, from every scanner) */
  scans: number;
};
export type Day = {
  date: string; today: string; timezone: string; closure: { kind: string; note: string | null } | null;
  school_day: { student: boolean; staff: boolean }; rules: Record<string, Rule>; counts: { student: Counts; staff: Counts }; rows: DayRow[];
};
export type Site = {
  id: string; label: string; location: string | null; health: "online" | "offline" | "error" | "waiting_setup" | "code_expired"; last_seen_at: string | null;
  agent_version: string | null; host: string | null; people_count: number | null; people_list_at: string | null; scans_today: number; last_error: string | null; enrolled_at: string | null;
  scanners?: Scanner[];
};
/** A fingerprint scanner read through ZKTime; `key` is ZKTime's machine number. */
export type Scanner = { id: string; key: string; name: string | null; last_scan_at: string | null; scans_today: number };
export const scannerName = (s: Pick<Scanner, "key" | "name">) => s.name || `Scanner ${s.key}`;
export type ScanDirection = "check_in" | "check_out" | "duplicate" | "pending";
export type PersonScans = {
  person: { id: string; person_type: "student" | "staff"; first_name: string; last_name: string; unique_code: string; grade_class: string | null; title: string | null };
  timezone: string; from: string; to: string;
  days: {
    day: string; status: DayStatus | null; first_in: string | null; last_out: string | null; minutes_late: number;
    scans: { at: string; direction: ScanDirection; scanner: string; scanner_key: string | null; pc: string | null }[];
  }[];
};
export type Overview = {
  date: string; school_day: { student: boolean; staff: boolean }; closure: Day["closure"]; rules: Day["rules"]; counts: Day["counts"];
  recent_scans: { id: string; badge: string; scanned_at: string; direction: string | null; first_name: string | null; last_name: string | null; person_type: string | null; grade_class: string | null }[];
  messages_today: { channel: string; status: string; n: number }[]; needs_details: number; people: { students: number; staff: number }; sites: Site[];
};
export type ScannerSync = {
  sites: { id: string; label: string; roster_received_at: string | null; people_on_scanner: number | null }[];
  still_on_scanner: { id: string; first_name: string; last_name: string; removed_at: string; badge: string; last_command: { status: string; result: string | null; at: string } | null }[];
  missing_from_scanner: { id: string; first_name: string; last_name: string; person_type: string; badge: string }[];
  pending_scanner_changes: { id: string; badge: string; name: string | null; status: string; requested_at: string; site: string }[];
};

/** "2026-12-08T07:42:10Z" -> "7:42 AM" in the browser's time (schools see their own local time). */
export const clock = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "—");

export function ago(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "never";
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export const fullName = (p: { first_name: string | null; last_name: string | null }) => [p.first_name, p.last_name].filter(Boolean).join(" ");
