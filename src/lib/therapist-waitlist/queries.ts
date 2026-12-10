import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { WaitlistStatus } from "./options";

export interface WaitlistEntry {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  profession: string;
  professionalBody: string;
  state: string;
  yearsInPractice: string;
  sessionMode: string;
  referredBy: string | null;
  status: WaitlistStatus;
  notes: string | null;
  contactedAt: string | null;
  invitedAt: string | null;
  createdAt: string;
  /**
   * Set once a therapist account with the same email exists, so the row
   * shows as Applied. verificationHref is null until they've sent their
   * credentials.
   */
  applied: { verificationHref: string | null; verificationStatus: string | null } | null;
}

const VERIFICATION_FILTER: Record<string, string> = {
  submitted: "pending",
  in_review: "pending",
  needs_more_info: "flagged",
  approved: "approved",
};

/** Admin-only. Newest first. Empty before migration 0120 is applied. */
export async function getTherapistWaitlist(): Promise<WaitlistEntry[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("therapist_waitlist")
    .select(
      "id, full_name, email, phone, profession, professional_body, state, years_in_practice, session_mode, referred_by, status, notes, contacted_at, invited_at, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error || !data) return [];

  // Which of these emails already have a therapist account, in chunks so
  // the filter stays a sensible size.
  const emails = data.map((r) => r.email);
  const accounts = new Map<string, string>();
  for (let i = 0; i < emails.length; i += 200) {
    const { data: users } = await admin
      .from("users")
      .select("id, email")
      .eq("role", "therapist")
      .in("email", emails.slice(i, i + 200));
    for (const u of users ?? []) accounts.set(u.email.toLowerCase(), u.id);
  }

  const latestRequest = new Map<string, { id: string; status: string }>();
  const therapistIds = [...accounts.values()];
  if (therapistIds.length > 0) {
    const { data: requests } = await admin
      .from("verification_requests")
      .select("id, status, therapist_id, submitted_at")
      .in("therapist_id", therapistIds)
      .order("submitted_at", { ascending: true });
    for (const r of requests ?? []) latestRequest.set(r.therapist_id, { id: r.id, status: r.status });
  }

  return data.map((r) => {
    const therapistId = accounts.get(r.email.toLowerCase());
    const request = therapistId ? latestRequest.get(therapistId) : undefined;
    const filter = request ? VERIFICATION_FILTER[request.status] : undefined;
    return {
      id: r.id,
      fullName: r.full_name,
      email: r.email,
      phone: r.phone,
      profession: r.profession,
      professionalBody: r.professional_body,
      state: r.state,
      yearsInPractice: r.years_in_practice,
      sessionMode: r.session_mode,
      referredBy: r.referred_by,
      status: r.status as WaitlistStatus,
      notes: r.notes,
      contactedAt: r.contacted_at,
      invitedAt: r.invited_at,
      createdAt: r.created_at,
      applied: therapistId
        ? {
            verificationHref:
              request && filter ? `/admin/verification?status=${filter}&applicationId=${request.id}` : null,
            verificationStatus: request?.status ?? null,
          }
        : null,
    };
  });
}

/** For the sidebar badge: people on the list nobody has contacted yet. */
export async function getNewTherapistWaitlistCount(): Promise<number> {
  const { count } = await createAdminClient()
    .from("therapist_waitlist")
    .select("id", { count: "exact", head: true })
    .eq("status", "new");
  return count ?? 0;
}
