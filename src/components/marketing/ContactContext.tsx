"use client";

import { createContext, useContext } from "react";
import { contact as builtIn } from "@/content/site";
import type { SiteContact } from "@/content/contact";

const Ctx = createContext<SiteContact>(builtIn);

export function ContactProvider({ value, children }: { value: SiteContact; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The website's contact details, as set in the owner console. */
export const useContact = () => useContext(Ctx);
