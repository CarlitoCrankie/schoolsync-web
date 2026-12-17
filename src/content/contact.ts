import { contact as builtIn, whatsappLink } from "./site";

/**
 * The contact details the public website shows. The owner edits them in the console (Website contacts);
 * anything left empty there falls back to the built-in values in content/site.ts.
 */
export type SiteContact = typeof builtIn;

type Settings = Partial<Record<"contact_phone" | "contact_phone_2" | "whatsapp" | "contact_email" | "contact_email_2" | "support_hours" | "address", string>>;

const digits = (s: string) => s.replace(/[^\d+]/g, "");
/** "024 195 2695" -> "+233241952695"; "+233 (0) 55 918 2000" -> "+233559182000" */
function international(phone: string): string {
  let d = phone.replace(/\(0\)/g, "");
  d = digits(d);
  if (d.startsWith("+")) return d;
  if (d.startsWith("00")) return `+${d.slice(2)}`;
  if (d.startsWith("0")) return `+233${d.slice(1)}`;
  return `+${d}`;
}

export function contactFrom(s: Settings): SiteContact {
  const emails = [s.contact_email, s.contact_email_2].filter((e): e is string => !!e?.trim());
  return {
    phoneMain: s.contact_phone ?? builtIn.phoneMain,
    phoneMainHref: s.contact_phone ? `tel:${international(s.contact_phone)}` : builtIn.phoneMainHref,
    phoneMobile: s.contact_phone_2 ?? builtIn.phoneMobile,
    phoneMobileHref: s.contact_phone_2 ? `tel:${international(s.contact_phone_2)}` : builtIn.phoneMobileHref,
    whatsapp: s.whatsapp ?? builtIn.whatsapp,
    whatsappHref: s.whatsapp ? whatsappLink(international(s.whatsapp).replace("+", "")) : builtIn.whatsappHref,
    emails: emails.length ? emails : builtIn.emails,
    hours: s.support_hours ?? builtIn.hours,
    city: s.address ?? builtIn.city,
  };
}

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "https://api.diamondattendance.com").replace(/\/$/, "");

/** Server-side: fetched at most once a minute; if the API can't be reached the built-in values are shown. */
export async function getSiteContact(): Promise<SiteContact> {
  try {
    const res = await fetch(`${API_URL}/public/site-settings`, { next: { revalidate: 60 }, signal: AbortSignal.timeout(3000) });
    if (!res.ok) return builtIn;
    return contactFrom((await res.json()) as Settings);
  } catch {
    return builtIn;
  }
}
