import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Who should sign off this therapist's report for this child.
 *
 * A platform-wide supervision (clinic_id null, granted by a Hayven admin)
 * covers all of the therapist's children, as before migration 0121. A clinic
 * supervision only covers care that belongs to that clinic, so a report for
 * one of the therapist's private clients never goes to a clinic supervisor,
 * matching what is_supervised_child() lets that supervisor read.
 *
 * Before 0121 has run the clinic columns don't exist; that read fails and
 * this falls back to the old rule (every active supervisor).
 */
export async function supervisorsForChildCare(therapistId: string, childId: string): Promise<string[]> {
  const admin = createAdminClient();

  const { data: scoped, error } = await admin
    .from("supervisor_assignments")
    .select("supervisor_id, clinic_id")
    .eq("therapist_id", therapistId)
    .eq("status", "active");

  if (error) {
    const { data: legacy } = await admin
      .from("supervisor_assignments")
      .select("supervisor_id")
      .eq("therapist_id", therapistId)
      .eq("status", "active");
    return (legacy ?? []).map((r) => r.supervisor_id as string);
  }
  if (!scoped || scoped.length === 0) return [];

  const { data: care } = await admin
    .from("therapist_child_assignments")
    .select("clinic_id")
    .eq("therapist_id", therapistId)
    .eq("child_id", childId)
    .eq("status", "active")
    .maybeSingle();
  const careClinic = (care?.clinic_id as string | null | undefined) ?? null;

  return scoped
    .filter((s) => s.clinic_id === null || (careClinic !== null && s.clinic_id === careClinic))
    .map((s) => s.supervisor_id as string);
}
