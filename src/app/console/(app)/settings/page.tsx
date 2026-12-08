"use client";

import { useEffect, useState } from "react";
import { Check, Globe, Mail, MapPin, MessageCircle, Phone, Clock } from "lucide-react";
import { Button, Field, PageHeader, Panel, PanelHeader, fieldClass, useToast } from "@/components/app/ui";
import { api, type SiteSettings } from "@/features/console/api";
import { contact as fallback } from "@/content/site";

const FIELDS: { key: keyof SiteSettings; label: string; hint?: string; icon: typeof Phone; placeholder: string; type?: string }[] = [
  { key: "contact_phone", label: "Office line", icon: Phone, placeholder: fallback.phoneMain },
  { key: "contact_phone_2", label: "Mobile", icon: Phone, placeholder: fallback.phoneMobile },
  { key: "whatsapp", label: "WhatsApp", hint: "With the country code, e.g. +233 55 000 0000", icon: MessageCircle, placeholder: fallback.whatsapp },
  { key: "contact_email", label: "Main email", hint: "Also where school admins are sent for support", icon: Mail, placeholder: fallback.emails[0], type: "email" },
  { key: "contact_email_2", label: "Second email (optional)", icon: Mail, placeholder: fallback.emails[1] ?? "", type: "email" },
  { key: "support_hours", label: "Support hours", icon: Clock, placeholder: fallback.hours },
  { key: "address", label: "City / address", icon: MapPin, placeholder: fallback.city },
];

/** What the public website shows in its header, contact section and footer. Blank = the built-in value. */
export default function WebsiteContacts() {
  const toast = useToast();
  const [values, setValues] = useState<SiteSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    api<SiteSettings>("/platform/site-settings")
      .then(setValues)
      .catch((e) => setErr(e.message));
  }, []);

  async function save() {
    if (!values) return;
    setBusy(true);
    setErr("");
    try {
      const body = Object.fromEntries(FIELDS.map((f) => [f.key, values[f.key]?.trim() ? values[f.key]!.trim() : null]));
      setValues(await api<SiteSettings>("/platform/site-settings", { method: "PATCH", body }));
      toast("Saved. The website shows them within a few minutes.");
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <div>
      <PageHeader eyebrow="Website" title="Website contacts" sub="The phone numbers and emails people see on diamondattendance.com. Leave a box empty to keep the one shown in grey." />
      <Panel className="max-w-2xl">
        <PanelHeader title="Contact details" sub="Shown in the header, the Contact section and the footer" right={<Globe className="h-4 w-4 text-faint" />} />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <Field key={f.key} label={f.label} hint={f.hint}>
              <div className="relative">
                <f.icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
                <input
                  className={fieldClass + " pl-9"}
                  type={f.type ?? "text"}
                  disabled={!values}
                  value={values?.[f.key] ?? ""}
                  placeholder={f.placeholder}
                  onChange={(e) => setValues((v) => ({ ...(v ?? {}), [f.key]: e.target.value }))}
                />
              </div>
            </Field>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-4">
          <p className="text-xs text-rose-600 dark:text-rose-400">{err}</p>
          <Button icon={Check} disabled={busy || !values} onClick={save}>
            Save
          </Button>
        </div>
      </Panel>
    </div>
  );
}
