import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import { getSession, type AppSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";

export interface OwnedClinic {
  id: string;
  name: string;
}

/**
 * Clinics this user owns, read through the service role (clinics has no
 * client grants). Empty before migration 0121, or for anyone who owns none.
 */
export const getOwnedClinics = cache(async function getOwnedClinics(userId: string): Promise<OwnedClinic[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("clinic_members")
    .select("clinic_id, clinics(name)")
    .eq("user_id", userId)
    .eq("status", "active")
    .eq("is_owner", true);
  if (error || !data) return [];
  return data
    .map((m) => ({
      id: m.clinic_id as string,
      name: (m.clinics as unknown as { name: string } | null)?.name ?? "Your clinic",
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
});

/**
 * The gate every owner page and owner action goes through. The owner pages
 * use the service role (they show counts across the clinic, which no RLS
 * policy grants), so this check is the whole of their authorisation: an
 * active owner membership of exactly this clinic, on a live session.
 */
export async function requireClinicOwner(clinicId: string): Promise<{ session: AppSession; clinic: OwnedClinic }> {
  const session = await getSession();
  if (!session || (session.role !== "clinic" && session.role !== "therapist")) redirect("/login");
  const clinic = (await getOwnedClinics(session.userId)).find((c) => c.id === clinicId);
  if (!clinic) redirect("/clinic");
  return { session, clinic };
}

/** Same check, for actions that return an error instead of redirecting. */
export async function checkClinicOwner(
  clinicId: string
): Promise<{ ok: true; session: AppSession; clinic: OwnedClinic } | { ok: false; error: string }> {
  const session = await getSession();
  if (!session || (session.role !== "clinic" && session.role !== "therapist")) {
    return { ok: false, error: "Please sign in again." };
  }
  const clinic = (await getOwnedClinics(session.userId)).find((c) => c.id === clinicId);
  if (!clinic) return { ok: false, error: "You don't manage this clinic." };
  return { ok: true, session, clinic };
}
