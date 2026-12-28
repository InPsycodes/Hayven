import type { Metadata, Viewport } from "next";
import { redirect } from "next/navigation";

import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Clinic" };

// The warm-dark .care-theme portal, same as the therapist and supervisor portals.
export const viewport: Viewport = {
  themeColor: "#17140F",
  colorScheme: "dark",
};

export default async function ClinicRootLayout({ children }: { children: React.ReactNode }) {
  // src/proxy.ts gates /clinic the same way; each clinic's own layout then
  // checks this person owns that clinic.
  const session = await getSession();
  if (!session || (session.role !== "clinic" && session.role !== "therapist")) redirect("/login");

  return (
    <div className="care-theme min-h-dvh w-full bg-care-bg text-care-ink">
      <div aria-hidden className="fixed inset-0 -z-10 bg-care-bg" />
      {children}
    </div>
  );
}
