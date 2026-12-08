import type { Metadata } from "next";
import { InviteFlow } from "@/features/auth/InviteFlow";

export const metadata: Metadata = { title: "Set up your account — Diamond Attendance", robots: { index: false } };

export default function InvitePage() {
  return <InviteFlow />;
}
