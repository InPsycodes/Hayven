import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { lagosDate } from "@/lib/payouts/rates";
import { hashInviteToken, inviteKind, looksLikeInviteToken, type InviteKind } from "./invite-rules";

/*
 * Everything here runs with the service role, after the caller's ownership
 * of the clinic has been checked (requireClinicOwner). It returns names,
 * roles and counts only. Session and report rows are read for their ids,
 * dates and status, never their content: a clinic owner has no access to
 * children's records, and nothing in this file may hand them any.
 */

export interface ClinicMemberRow {
  memberId: string;
  userId: string;
  name: string;
  email: string;
  isOwner: boolean;
  isSupervisor: boolean;
  /** A therapist account (can see children); false for a clinic manager account. */
  isTherapist: boolean;
  /** Set once they've finished their therapist profile. */
  therapistProfileId: string | null;
  verification: "verified" | "pending" | "not_started" | "rejected";
  discipline: string | null;
  /** Their Hayven bookings are paid to this clinic (set by Hayven, 0111). */
  paidThroughClinic: boolean;
  supervisorUserId: string | null;
  supervisorName: string | null;
  children: number;
  sessionsLast7Days: number;
  /** Session records still in draft two days or more after the session. */
  draftsOverdue: number;
  joinedAt: string;
}

export interface ClinicInviteRow {
  id: string;
  email: string;
  kind: InviteKind;
  supervisorName: string | null;
  createdAt: string;
  expiresAt: string;
  expired: boolean;
  /** Expired, or sent more than three days ago and still not accepted. */
  stale: boolean;
}

export interface ClinicWorkspace {
  id: string;
  name: string;
  pilotEndsOn: string | null;
  inPilot: boolean;
  pilotRate: number;
  commissionRate: number;
  members: ClinicMemberRow[];
  invites: ClinicInviteRow[];
  /** Distinct children whose care with a clinic therapist belongs to this clinic. */
  childrenInCare: number;
  sessionsLast7Days: number;
  draftsOverdue: number;
}

function daysAgo(n: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return lagosDate(d.toISOString());
}

/** Null when the clinic doesn't exist or migration 0121 hasn't run. */
export async function getClinicWorkspace(clinicId: string): Promise<ClinicWorkspace | null> {
  const admin = createAdminClient();

  const { data: clinic, error: clinicError } = await admin
    .from("clinics")
    .select("id, name, pilot_ends_on, pilot_rate, commission_rate")
    .eq("id", clinicId)
    .maybeSingle();
  if (clinicError || !clinic) return null;

  const [{ data: memberRows, error: memberError }, { data: inviteRows }] = await Promise.all([
    admin
      .from("clinic_members")
      .select("id, user_id, is_owner, is_supervisor, joined_at, users!clinic_members_user_id_fkey(full_name, email, role)")
      .eq("clinic_id", clinicId)
      .eq("status", "active"),
    admin
      .from("clinic_invites")
      .select("id, email, is_owner, is_supervisor, supervisor_user_id, created_at, expires_at")
      .eq("clinic_id", clinicId)
      .eq("status", "pending")
      .order("created_at", { ascending: false }),
  ]);
  if (memberError) return null;

  const members = (memberRows ?? []).map((m) => {
    const u = m.users as unknown as { full_name: string | null; email: string | null; role: string } | null;
    return {
      memberId: m.id as string,
      userId: m.user_id as string,
      name: u?.full_name?.trim() || u?.email || "Unnamed",
      email: u?.email ?? "",
      role: u?.role ?? "",
      isOwner: m.is_owner as boolean,
      isSupervisor: m.is_supervisor as boolean,
      joinedAt: m.joined_at as string,
    };
  });
  const userIds = members.map((m) => m.userId);
  const nameByUser = new Map(members.map((m) => [m.userId, m.name]));

  const { data: profiles } = userIds.length
    ? await admin
        .from("therapist_profiles")
        .select("id, user_id, clinic_id, verification_status, therapist_specialties(specialties(name))")
        .in("user_id", userIds)
    : { data: [] };
  const profileByUser = new Map((profiles ?? []).map((p) => [p.user_id as string, p]));
  const profileIds = (profiles ?? []).map((p) => p.id as string);

  const [{ data: supervision }, { data: care }] = await Promise.all([
    admin
      .from("supervisor_assignments")
      .select("therapist_id, supervisor_id")
      .eq("clinic_id", clinicId)
      .eq("status", "active"),
    admin
      .from("therapist_child_assignments")
      .select("therapist_id, child_id")
      .eq("clinic_id", clinicId)
      .eq("status", "active"),
  ]);
  const supervisorByTherapist = new Map((supervision ?? []).map((s) => [s.therapist_id as string, s.supervisor_id as string]));

  const careKeys = new Set((care ?? []).map((c) => `${c.therapist_id}:${c.child_id}`));
  const childrenByTherapist = new Map<string, Set<string>>();
  for (const c of care ?? []) {
    const set = childrenByTherapist.get(c.therapist_id as string) ?? new Set<string>();
    set.add(c.child_id as string);
    childrenByTherapist.set(c.therapist_id as string, set);
  }

  // Ids, dates and status only, and only for the clinic's own care.
  const weekAgo = daysAgo(7);
  const twoDaysAgo = daysAgo(2);
  const { data: sessions } = profileIds.length
    ? await admin
        .from("therapy_sessions")
        .select("therapist_id, child_id, session_date, status")
        .in("therapist_id", profileIds)
        .gte("session_date", daysAgo(90))
    : { data: [] };
  const recent = new Map<string, number>();
  const drafts = new Map<string, number>();
  for (const s of sessions ?? []) {
    if (!careKeys.has(`${s.therapist_id}:${s.child_id}`)) continue;
    const t = s.therapist_id as string;
    if ((s.session_date as string) >= weekAgo) recent.set(t, (recent.get(t) ?? 0) + 1);
    if (s.status === "draft" && (s.session_date as string) <= twoDaysAgo) drafts.set(t, (drafts.get(t) ?? 0) + 1);
  }

  const rows: ClinicMemberRow[] = members.map((m) => {
    const p = profileByUser.get(m.userId);
    const pid = (p?.id as string | undefined) ?? null;
    const status = p?.verification_status as string | undefined;
    const specialties = (p?.therapist_specialties as unknown as { specialties: { name: string } | null }[] | undefined) ?? [];
    const supervisorUserId = pid ? supervisorByTherapist.get(pid) ?? null : null;
    return {
      memberId: m.memberId,
      userId: m.userId,
      name: m.name,
      email: m.email,
      isOwner: m.isOwner,
      isSupervisor: m.isSupervisor,
      isTherapist: m.role === "therapist",
      therapistProfileId: pid,
      verification: !p ? "not_started" : status === "verified" ? "verified" : status === "rejected" ? "rejected" : "pending",
      discipline: specialties.map((s) => s.specialties?.name).find(Boolean) ?? null,
      paidThroughClinic: p?.clinic_id === clinicId,
      supervisorUserId,
      supervisorName: supervisorUserId ? nameByUser.get(supervisorUserId) ?? "Former member" : null,
      children: pid ? childrenByTherapist.get(pid)?.size ?? 0 : 0,
      sessionsLast7Days: pid ? recent.get(pid) ?? 0 : 0,
      draftsOverdue: pid ? drafts.get(pid) ?? 0 : 0,
      joinedAt: m.joinedAt,
    };
  });
  rows.sort((a, b) => Number(b.isOwner) - Number(a.isOwner) || a.name.localeCompare(b.name));

  const now = new Date().toISOString();
  const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
  const invites: ClinicInviteRow[] = (inviteRows ?? []).map((i) => ({
    id: i.id,
    email: i.email,
    kind: inviteKind(i),
    supervisorName: i.supervisor_user_id ? nameByUser.get(i.supervisor_user_id) ?? null : null,
    createdAt: i.created_at,
    expiresAt: i.expires_at,
    expired: i.expires_at < now,
    stale: i.expires_at < now || i.created_at < threeDaysAgo,
  }));

  const today = lagosDate(null);
  const pilotEndsOn = (clinic.pilot_ends_on as string | null) ?? null;
  return {
    id: clinic.id,
    name: clinic.name,
    pilotEndsOn,
    inPilot: !!pilotEndsOn && today <= pilotEndsOn,
    pilotRate: Number(clinic.pilot_rate),
    commissionRate: Number(clinic.commission_rate),
    members: rows,
    invites,
    childrenInCare: new Set((care ?? []).map((c) => c.child_id as string)).size,
    sessionsLast7Days: rows.reduce((n, r) => n + r.sessionsLast7Days, 0),
    draftsOverdue: rows.reduce((n, r) => n + r.draftsOverdue, 0),
  };
}

export interface InviteForLanding {
  id: string;
  clinicId: string;
  clinicName: string;
  email: string;
  kind: InviteKind;
  supervisorUserId: string | null;
  invitedByName: string | null;
  state: "pending" | "expired" | "accepted" | "revoked";
}

/** The invite behind an emailed link, or null for an unknown token. */
export async function getInviteByToken(token: string): Promise<InviteForLanding | null> {
  if (!looksLikeInviteToken(token)) return null;
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("clinic_invites")
    .select("id, clinic_id, email, is_owner, is_supervisor, supervisor_user_id, status, expires_at, clinics(name), inviter:users!clinic_invites_invited_by_fkey(full_name)")
    .eq("token_hash", hashInviteToken(token))
    .maybeSingle();
  if (error || !data) return null;
  const status = data.status as "pending" | "accepted" | "revoked";
  return {
    id: data.id,
    clinicId: data.clinic_id,
    clinicName: (data.clinics as unknown as { name: string } | null)?.name ?? "A clinic",
    email: data.email,
    kind: inviteKind(data),
    supervisorUserId: data.supervisor_user_id,
    invitedByName: (data.inviter as unknown as { full_name: string | null } | null)?.full_name ?? null,
    state: status === "pending" && data.expires_at < new Date().toISOString() ? "expired" : status,
  };
}
