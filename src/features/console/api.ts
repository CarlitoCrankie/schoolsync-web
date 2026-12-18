"use client";

import type { Scanner } from "@/features/school/api";
import type { Institution } from "@/features/auth/data";

/**
 * The owner console talks to the real API (api.diamondattendance.com) with the owner's session cookie.
 * The cookie is httpOnly and set by the API itself, so this code never sees or stores it.
 */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "https://api.diamondattendance.com").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

const MESSAGES: Record<string, string> = {
  invalid_credentials: "That email and password don't match an owner account.",
  code_required: "Enter the 6-digit code from your authenticator app.",
  locked: "Too many wrong attempts. The account is locked for 15 minutes.",
  rate_limited: "Too many attempts from this network. Wait a minute and try again.",
  signed_out: "You were signed out. Please sign in again.",
  slug_taken: "That web address is already used by another institution.",
  disable_first: "Disable the institution before deleting it.",
  confirmation_mismatch: "The name you typed doesn't match.",
  site_not_found_or_already_set_up: "That PC is already set up, so it doesn't need a code.",
};

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method: init.method ?? "GET",
      credentials: "include",
      cache: "no-store",
      headers: { "Content-Type": "application/json", "X-Diamond-Console": "1" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError(0, "network", "Can't reach the DiamondAttendance API. Check your internet connection.");
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const d = (data ?? {}) as { error?: string; issues?: { path?: string; message?: string }[]; message?: string | string[] };
    const code = d.error ?? String(res.status);
    const detail = d.issues?.map((i) => `${i.path ? `${i.path}: ` : ""}${i.message}`).join("; ") ?? (Array.isArray(d.message) ? d.message.join("; ") : d.message);
    if (res.status === 401 && code === "signed_out" && typeof window !== "undefined" && !location.pathname.endsWith("/login")) {
      location.href = `${location.pathname.startsWith("/console") ? "/console" : ""}/login?reason=expired`;
    }
    throw new ApiError(res.status, code, MESSAGES[code] ?? detail ?? `The API answered ${res.status}.`);
  }
  return data as T;
}

// ───────────── shapes returned by the API ─────────────
export type Owner = { id: string; email: string; name: string | null; role: "super_admin" };

export type ApiInstitution = {
  id: string; slug: string; code: string; name: string; type: string; city: string | null; address: string | null; timezone: string;
  status: "active" | "disabled"; disabled_at: string | null; disabled_reason: string | null; created_at: string;
  contact_person: string | null; email: string | null; phone: string | null; is_test: boolean;
  sms_enabled: boolean; sms_sender_id: string | null; sms_monthly_cap: number | null; email_enabled: boolean;
  logo_url: string | null; primary_color: string | null; secondary_color: string | null;
  students: number; staff: number; present_today: number; sites: number; sites_online: number; last_agent_seen: string | null;
};

export type SiteHealth = "online" | "offline" | "error" | "waiting_setup" | "code_expired";
export type ApiSite = {
  id: string; institution_id: string; institution: string; institution_status: string; label: string; location: string | null;
  created_at: string; enrolled_at: string | null; last_seen_at: string | null; agent_version: string | null; host: string | null;
  source_ok: boolean | null; last_error: string | null; pending_scans: number | null; clock_skew_seconds: number | null;
  devices: Record<string, unknown> | unknown[] | null; people_list_at: string | null; people_count: number | null;
  code_expires_at: string | null; scans_today: number; health: SiteHealth;
  scanners?: Scanner[];
};

export type Overview = {
  institutions: { active: number; disabled: number; schools: number };
  people: { students: number; staff: number; total: number };
  today: { checked_in: number };
  sites: { total: number; online: number };
  attention: { institution_id: string; institution: string; site_id: string; site: string; health: SiteHealth; since: string | null; detail: string | null }[];
};

export type SiteSettings = Partial<Record<"contact_phone" | "contact_phone_2" | "whatsapp" | "contact_email" | "contact_email_2" | "support_hours" | "address", string>>;

/** Our type names for people; the API's for the database. */
export const typeLabel = (t: string) => (t === "school" ? "School" : "Organisation");

/** Shape the shared InstitutionMark badge expects. */
export function markOf(i: Pick<ApiInstitution, "slug" | "name" | "type" | "city" | "logo_url" | "primary_color" | "secondary_color" | "status" | "phone" | "email">): Institution {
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
    contact: { phone: i.phone ?? "", email: i.email ?? "" }, active: i.status === "active",
  };
}

export function ago(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "never";
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export const HEALTH: Record<SiteHealth, { label: string; tone: "emerald" | "rose" | "amber" | "slate" | "sky" }> = {
  online: { label: "Online", tone: "emerald" },
  offline: { label: "Offline", tone: "rose" },
  error: { label: "Can't read ZKTime", tone: "amber" },
  waiting_setup: { label: "Waiting for setup", tone: "sky" },
  code_expired: { label: "Setup code expired", tone: "slate" },
};
