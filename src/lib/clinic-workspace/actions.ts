"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { getSession, type AppSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAuditEvent } from "@/lib/audit/log";
import { checkRateLimit } from "@/lib/rate-limit/check";
import { sendEmail, renderNotificationEmail } from "@/lib/email/send";
import { SITE_URL } from "@/lib/seo/metadata";
import type { UserRole } from "@/data/types";
import { checkClinicOwner } from "./access";
import { getInviteByToken, type InviteForLanding } from "./queries";
import {
  INVITE_TTL_DAYS,
  canAcceptWithRole,
  generateInviteToken,
  hashInviteToken,
  isPlausibleEmail,
  normaliseEmail,
  passwordProblem,
  roleForNewAccount,
  type InviteKind,
} from "./invite-rules";

/*
 * Clinic owner actions use the service role: they change memberships and
 * supervision, which no RLS policy lets a client write. Every one starts
 * with checkClinicOwner, and every row it touches is re-checked to belong
 * to that same clinic.
 */

type Admin = ReturnType<typeof createAdminClient>;

/** Plain forms: each owner action ends by redirecting back to the staff page with a message. */
function backToStaff(clinicId: string, params: Record<string, string>): never {
  redirect(`/clinic/${clinicId}/staff?${new URLSearchParams(params).toString()}`);
}

function expiresAt(): string {
  return new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

function inviteUrl(token: string): string {
  return `${SITE_URL}/join-clinic/${token}`;
}

const KIND_SENTENCE: Record<InviteKind, string> = {
  therapist: "to join their team on Hayven as a therapist",
  supervisor: "to join their team on Hayven as a therapist and clinical supervisor",
  owner: "to help manage the clinic on Hayven",
};

async function sendInviteEmail(params: { to: string; clinicName: string; inviterName: string; kind: InviteKind; token: string }) {
  const body =
    `${params.inviterName} at ${params.clinicName} has invited you ${KIND_SENTENCE[params.kind]}.\n\n` +
    (params.kind === "owner"
      ? "You'll see who works at the clinic and how busy the team is. Children's records stay with their therapists and supervisors."
      : "If you already use Hayven, you keep your account and your own practice.") +
    `\n\nThis link works for ${INVITE_TTL_DAYS} days.`;
  await sendEmail({
    to: params.to,
    subject: `${params.clinicName} has invited you to Hayven`,
    html: renderNotificationEmail(`Join ${params.clinicName} on Hayven`, body, {
      actionUrl: inviteUrl(params.token),
      actionLabel: "Open the invite",
      footerNote: `You're receiving this because ${params.clinicName} invited this email address to Hayven. If you weren't expecting it, you can ignore it.`,
    }),
  });
}

/** Creates (or replaces) a pending invite and emails it. Shared by owners and Hayven admins. */
async function createInvite(
  admin: Admin,
  params: {
    actor: AppSession;
    clinicId: string;
    clinicName: string;
    email: string;
    kind: InviteKind;
    supervisorUserId: string | null;
  }
): Promise<{ ok: true } | { ok: false; error: string }> {
  // Already a member? Look the address up among the clinic's active members.
  const { data: existingUser } = await admin.from("users").select("id").eq("email", params.email).maybeSingle();
  if (existingUser) {
    const { data: member } = await admin
      .from("clinic_members")
      .select("id")
      .eq("clinic_id", params.clinicId)
      .eq("user_id", existingUser.id)
      .eq("status", "active")
      .maybeSingle();
    if (member) return { ok: false, error: "That person is already part of the clinic." };
  }

  // One pending invite per address: a new one replaces the old.
  await admin
    .from("clinic_invites")
    .update({ status: "revoked" })
    .eq("clinic_id", params.clinicId)
    .eq("email", params.email)
    .eq("status", "pending");

  const token = generateInviteToken();
  const { data: invite, error } = await admin
    .from("clinic_invites")
    .insert({
      clinic_id: params.clinicId,
      email: params.email,
      is_owner: params.kind === "owner",
      is_supervisor: params.kind === "supervisor",
      supervisor_user_id: params.kind === "owner" ? null : params.supervisorUserId,
      token_hash: hashInviteToken(token),
      invited_by: params.actor.userId,
      expires_at: expiresAt(),
    })
    .select("id")
    .single();
  if (error || !invite) return { ok: false, error: "Couldn't create the invite. Has migration 0121 been run?" };

  await sendInviteEmail({
    to: params.email,
    clinicName: params.clinicName,
    inviterName: params.actor.name || "Someone",
    kind: params.kind,
    token,
  });
  await logAuditEvent({
    actor: params.actor,
    action: "clinic.invite",
    entityType: "clinic",
    entityId: params.clinicId,
    metadata: { invite_id: invite.id, kind: params.kind },
  });
  return { ok: true };
}

/** An active supervisor of this clinic, by user id. */
async function isActiveClinicSupervisor(admin: Admin, clinicId: string, userId: string): Promise<boolean> {
  const { data } = await admin
    .from("clinic_members")
    .select("id")
    .eq("clinic_id", clinicId)
    .eq("user_id", userId)
    .eq("status", "active")
    .eq("is_supervisor", true)
    .maybeSingle();
  return !!data;
}

/** A member row of this clinic, with the facts the owner actions need. */
async function getMember(admin: Admin, clinicId: string, memberId: string) {
  const { data } = await admin
    .from("clinic_members")
    .select("id, user_id, is_owner, is_supervisor, users!clinic_members_user_id_fkey(role, full_name)")
    .eq("id", memberId)
    .eq("clinic_id", clinicId)
    .eq("status", "active")
    .maybeSingle();
  if (!data) return null;
  const u = data.users as unknown as { role: UserRole; full_name: string | null } | null;
  const { data: profile } = await admin.from("therapist_profiles").select("id, clinic_id").eq("user_id", data.user_id).maybeSingle();
  return {
    id: data.id as string,
    userId: data.user_id as string,
    isOwner: data.is_owner as boolean,
    isSupervisor: data.is_supervisor as boolean,
    role: u?.role ?? null,
    name: u?.full_name ?? "This person",
    therapistProfileId: (profile?.id as string | undefined) ?? null,
    paidThroughClinic: profile?.clinic_id === clinicId,
  };
}

// --- owner: invites ---------------------------------------------------------

export async function inviteToClinic(clinicId: string, formData: FormData): Promise<void> {
  const check = await checkClinicOwner(clinicId);
  if (!check.ok) backToStaff(clinicId, { error: check.error });

  const email = normaliseEmail(String(formData.get("email") ?? ""));
  const kindRaw = String(formData.get("kind") ?? "");
  const supervisorRaw = String(formData.get("supervisorUserId") ?? "");
  if (!isPlausibleEmail(email)) backToStaff(clinicId, { error: "Enter a valid email address." });
  if (kindRaw !== "therapist" && kindRaw !== "supervisor" && kindRaw !== "owner") {
    backToStaff(clinicId, { error: "Choose a role." });
  }
  const kind = kindRaw as InviteKind;

  const admin = createAdminClient();
  let supervisorUserId: string | null = null;
  if (supervisorRaw && kind !== "owner") {
    if (!(await isActiveClinicSupervisor(admin, clinicId, supervisorRaw))) {
      backToStaff(clinicId, { error: "Choose a supervisor from your team." });
    }
    supervisorUserId = supervisorRaw;
  }

  const allowed = await checkRateLimit(`clinic-invite:${clinicId}`, 30, 60 * 60);
  if (!allowed) backToStaff(clinicId, { error: "That's a lot of invites in an hour. Please try again later." });

  const result = await createInvite(admin, {
    actor: check.session,
    clinicId,
    clinicName: check.clinic.name,
    email,
    kind,
    supervisorUserId,
  });
  if (!result.ok) backToStaff(clinicId, { error: result.error });
  revalidatePath(`/clinic/${clinicId}`);
  backToStaff(clinicId, { saved: `Invite sent to ${email}.` });
}

export async function resendClinicInvite(clinicId: string, formData: FormData): Promise<void> {
  const check = await checkClinicOwner(clinicId);
  if (!check.ok) backToStaff(clinicId, { error: check.error });
  const inviteId = String(formData.get("inviteId") ?? "");

  const admin = createAdminClient();
  const { data: invite } = await admin
    .from("clinic_invites")
    .select("id, email, is_owner, is_supervisor")
    .eq("id", inviteId)
    .eq("clinic_id", clinicId)
    .eq("status", "pending")
    .maybeSingle();
  if (!invite) backToStaff(clinicId, { error: "That invite has already been used or withdrawn." });

  const allowed = await checkRateLimit(`clinic-invite:${clinicId}`, 30, 60 * 60);
  if (!allowed) backToStaff(clinicId, { error: "That's a lot of invites in an hour. Please try again later." });

  // A fresh token, so an older copy of the link stops working.
  const token = generateInviteToken();
  const { error } = await admin
    .from("clinic_invites")
    .update({ token_hash: hashInviteToken(token), expires_at: expiresAt() })
    .eq("id", invite.id);
  if (error) backToStaff(clinicId, { error: "Couldn't resend the invite. Please try again." });

  const kind: InviteKind = invite.is_owner ? "owner" : invite.is_supervisor ? "supervisor" : "therapist";
  await sendInviteEmail({ to: invite.email, clinicName: check.clinic.name, inviterName: check.session.name || "Someone", kind, token });
  await logAuditEvent({ actor: check.session, action: "clinic.invite_resend", entityType: "clinic", entityId: clinicId, metadata: { invite_id: invite.id } });
  backToStaff(clinicId, { saved: `Invite sent again to ${invite.email}.` });
}

export async function revokeClinicInvite(clinicId: string, formData: FormData): Promise<void> {
  const check = await checkClinicOwner(clinicId);
  if (!check.ok) backToStaff(clinicId, { error: check.error });
  const inviteId = String(formData.get("inviteId") ?? "");

  const { data, error } = await createAdminClient()
    .from("clinic_invites")
    .update({ status: "revoked" })
    .eq("id", inviteId)
    .eq("clinic_id", clinicId)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (error || !data) backToStaff(clinicId, { error: "That invite has already been used or withdrawn." });

  await logAuditEvent({ actor: check.session, action: "clinic.invite_revoke", entityType: "clinic", entityId: clinicId, metadata: { invite_id: inviteId } });
  revalidatePath(`/clinic/${clinicId}`);
  backToStaff(clinicId, { saved: "Invite withdrawn. The link no longer works." });
}

// --- owner: supervision and membership --------------------------------------

/** Make a member a supervisor at this clinic, or stop them being one. */
export async function setClinicSupervisorRole(clinicId: string, formData: FormData): Promise<void> {
  const check = await checkClinicOwner(clinicId);
  if (!check.ok) backToStaff(clinicId, { error: check.error });
  const memberId = String(formData.get("memberId") ?? "");
  const makeSupervisor = formData.get("makeSupervisor") === "true";

  const admin = createAdminClient();
  const member = await getMember(admin, clinicId, memberId);
  if (!member) backToStaff(clinicId, { error: "That person isn't part of the clinic." });
  if (makeSupervisor && member.role !== "therapist") {
    backToStaff(clinicId, { error: "Only therapists can supervise. A manager account can't see children's records." });
  }

  const { error } = await admin.from("clinic_members").update({ is_supervisor: makeSupervisor }).eq("id", member.id);
  if (error) backToStaff(clinicId, { error: "Couldn't save that. Please try again." });

  if (!makeSupervisor) {
    // Their supervision at this clinic ends now; anything a Hayven admin
    // granted platform-wide (clinic_id null) is untouched.
    await admin
      .from("supervisor_assignments")
      .update({ status: "ended", ended_on: new Date().toISOString().slice(0, 10) })
      .eq("clinic_id", clinicId)
      .eq("supervisor_id", member.userId)
      .eq("status", "active");
  }

  await logAuditEvent({
    actor: check.session,
    action: "clinic.member_supervisor_role",
    entityType: "clinic",
    entityId: clinicId,
    metadata: { member_id: member.id, supervisor: makeSupervisor },
  });
  revalidatePath(`/clinic/${clinicId}`);
  backToStaff(clinicId, {
    saved: makeSupervisor
      ? `${member.name} can now supervise. Choose who they supervise in the team list.`
      : `${member.name} no longer supervises anyone at the clinic.`,
  });
}

/** Choose (or clear) who supervises a therapist's work at this clinic. */
export async function setTherapistSupervisor(clinicId: string, formData: FormData): Promise<void> {
  const check = await checkClinicOwner(clinicId);
  if (!check.ok) backToStaff(clinicId, { error: check.error });
  const memberId = String(formData.get("memberId") ?? "");
  const supervisorUserId = String(formData.get("supervisorUserId") ?? "");

  const admin = createAdminClient();
  const member = await getMember(admin, clinicId, memberId);
  if (!member) backToStaff(clinicId, { error: "That person isn't part of the clinic." });
  if (!member.therapistProfileId) {
    backToStaff(clinicId, { error: `${member.name} needs to finish their therapist profile first.` });
  }
  if (supervisorUserId) {
    if (supervisorUserId === member.userId) backToStaff(clinicId, { error: "A therapist can't supervise themselves." });
    if (!(await isActiveClinicSupervisor(admin, clinicId, supervisorUserId))) {
      backToStaff(clinicId, { error: "Choose a supervisor from your team." });
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  await admin
    .from("supervisor_assignments")
    .update({ status: "ended", ended_on: today })
    .eq("clinic_id", clinicId)
    .eq("therapist_id", member.therapistProfileId)
    .eq("status", "active");

  if (supervisorUserId) {
    const { error } = await admin.from("supervisor_assignments").insert({
      supervisor_id: supervisorUserId,
      therapist_id: member.therapistProfileId,
      clinic_id: clinicId,
    });
    if (error) {
      // supervisor_assignments allows one active row per pair (0024): a
      // Hayven admin may already have paired them platform-wide.
      backToStaff(clinicId, {
        error: error.code === "23505" ? "They're already paired through Hayven, so nothing needed changing." : "Couldn't save the supervisor. Please try again.",
      });
    }
  }

  await logAuditEvent({
    actor: check.session,
    action: "clinic.member_supervisor_assign",
    entityType: "clinic",
    entityId: clinicId,
    metadata: { member_id: member.id, supervisor_user_id: supervisorUserId || null },
  });
  revalidatePath(`/clinic/${clinicId}`);
  backToStaff(clinicId, {
    saved: supervisorUserId
      ? `Supervisor saved. ${member.name}'s reports for clinic children now go to them for sign-off.`
      : `${member.name} no longer has a supervisor at the clinic.`,
  });
}

/**
 * Removes someone from the clinic. Their Hayven account and any private
 * practice stay theirs. What ends straight away: their membership, their
 * supervision at this clinic (either way round), and their care of the
 * clinic's children, so they can no longer open those records.
 */
export async function removeClinicMember(clinicId: string, formData: FormData): Promise<void> {
  const check = await checkClinicOwner(clinicId);
  if (!check.ok) backToStaff(clinicId, { error: check.error });
  const memberId = String(formData.get("memberId") ?? "");

  const admin = createAdminClient();
  const member = await getMember(admin, clinicId, memberId);
  if (!member) backToStaff(clinicId, { error: "That person isn't part of the clinic." });
  if (member.userId === check.session.userId) {
    backToStaff(clinicId, { error: "You can't remove yourself. Ask another owner, or contact Hayven." });
  }

  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  const { error } = await admin
    .from("clinic_members")
    .update({ status: "removed", removed_at: now, removed_by: check.session.userId })
    .eq("id", member.id)
    .eq("status", "active");
  if (error) backToStaff(clinicId, { error: "Couldn't remove them. Please try again." });

  await admin
    .from("supervisor_assignments")
    .update({ status: "ended", ended_on: today })
    .eq("clinic_id", clinicId)
    .eq("supervisor_id", member.userId)
    .eq("status", "active");
  if (member.therapistProfileId) {
    await admin
      .from("supervisor_assignments")
      .update({ status: "ended", ended_on: today })
      .eq("clinic_id", clinicId)
      .eq("therapist_id", member.therapistProfileId)
      .eq("status", "active");
    await admin
      .from("therapist_child_assignments")
      .update({ status: "ended", ended_on: today })
      .eq("clinic_id", clinicId)
      .eq("therapist_id", member.therapistProfileId)
      .eq("status", "active");
  }

  await logAuditEvent({ actor: check.session, action: "clinic.member_remove", entityType: "clinic", entityId: clinicId, metadata: { member_id: member.id } });
  revalidatePath(`/clinic/${clinicId}`);
  backToStaff(clinicId, {
    saved: member.paidThroughClinic
      ? `${member.name} has left the clinic. Their Hayven bookings are still paid to the clinic until Hayven changes that, so let us know.`
      : `${member.name} has left the clinic.`,
  });
}

// --- Hayven admin: the first owner ------------------------------------------

/** From /admin/clinics/[id]: invite the clinic's owner or manager. */
export async function inviteClinicOwnerAsAdmin(clinicId: string, formData: FormData): Promise<void> {
  const session = await getSession();
  if (!session || session.role !== "admin") redirect("/login");
  function back(params: Record<string, string>): never {
    redirect(`/admin/clinics/${clinicId}?${new URLSearchParams(params).toString()}`);
  }

  const email = normaliseEmail(String(formData.get("email") ?? ""));
  if (!isPlausibleEmail(email)) back({ error: "Enter a valid email address for the owner." });

  const admin = createAdminClient();
  const { data: clinic } = await admin.from("clinics").select("id, name").eq("id", clinicId).maybeSingle();
  if (!clinic) back({ error: "Clinic not found." });

  const result = await createInvite(admin, { actor: session, clinicId, clinicName: clinic.name, email, kind: "owner", supervisorUserId: null });
  if (!result.ok) back({ error: result.error });
  revalidatePath(`/admin/clinics/${clinicId}`);
  back({ saved: `Owner invite sent to ${email}.` });
}

// --- accepting an invite ----------------------------------------------------

/**
 * Applies an accepted invite to a user who is already checked as eligible:
 * membership (or extra flags on an existing one), the chosen supervisor,
 * and the invite marked used. Returns where to send them next.
 */
async function applyInvite(admin: Admin, invite: InviteForLanding, userId: string, role: UserRole): Promise<string> {
  const { data: existing } = await admin
    .from("clinic_members")
    .select("id, is_owner, is_supervisor")
    .eq("clinic_id", invite.clinicId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();

  const isOwner = invite.kind === "owner";
  const isSupervisor = invite.kind === "supervisor";
  if (existing) {
    await admin
      .from("clinic_members")
      .update({ is_owner: existing.is_owner || isOwner, is_supervisor: existing.is_supervisor || isSupervisor })
      .eq("id", existing.id);
  } else {
    const { error } = await admin.from("clinic_members").insert({
      clinic_id: invite.clinicId,
      user_id: userId,
      is_owner: isOwner,
      is_supervisor: isSupervisor,
    });
    if (error) throw new Error(`clinic membership insert failed: ${error.message}`);
  }

  const { data: profile } = await admin.from("therapist_profiles").select("id").eq("user_id", userId).maybeSingle();
  if (profile && invite.supervisorUserId && invite.supervisorUserId !== userId) {
    if (await isActiveClinicSupervisor(admin, invite.clinicId, invite.supervisorUserId)) {
      // Ignore a duplicate: an existing platform pairing already covers it.
      await admin.from("supervisor_assignments").insert({
        supervisor_id: invite.supervisorUserId,
        therapist_id: profile.id,
        clinic_id: invite.clinicId,
      });
    }
  }

  await admin
    .from("clinic_invites")
    .update({ status: "accepted", accepted_at: new Date().toISOString(), accepted_by: userId })
    .eq("id", invite.id)
    .eq("status", "pending");

  await logAuditEvent({
    actor: { userId, role },
    action: "clinic.invite_accept",
    entityType: "clinic",
    entityId: invite.clinicId,
    metadata: { invite_id: invite.id, kind: invite.kind },
  });

  if (isOwner) return `/clinic/${invite.clinicId}`;
  if (role === "therapist" && !profile) return "/signup/credentials";
  if (isSupervisor) return "/supervisor";
  return "/therapist";
}

export type AcceptState = { error?: string };

/** Signed in already: accept with the current account. */
export async function acceptClinicInvite(token: string): Promise<AcceptState> {
  const session = await getSession();
  if (!session) return { error: "Please sign in first." };

  const invite = await getInviteByToken(token);
  if (!invite || invite.state !== "pending") return { error: "This invite has expired or has already been used." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email || normaliseEmail(user.email) !== invite.email) {
    return { error: `This invite is for ${invite.email}. Sign in with that email to accept it.` };
  }
  const eligible = canAcceptWithRole(invite.kind, session.role);
  if (!eligible.ok) return { error: eligible.error };

  let next: string;
  try {
    next = await applyInvite(createAdminClient(), invite, session.userId, session.role);
  } catch (err) {
    console.error("acceptClinicInvite failed", invite.id, err);
    return { error: "Something went wrong joining the clinic. Please try again." };
  }
  redirect(next);
}

/** No account yet: create one for the invited address, sign in, accept. */
export async function createAccountAndAcceptInvite(token: string, _prev: AcceptState, formData: FormData): Promise<AcceptState> {
  const invite = await getInviteByToken(token);
  if (!invite || invite.state !== "pending") return { error: "This invite has expired or has already been used." };

  const fullName = String(formData.get("fullName") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (fullName.length < 2 || fullName.length > 120) return { error: "Enter your full name." };
  const problem = passwordProblem(password);
  if (problem) return { error: problem };
  if (formData.get("agree") !== "on") {
    return { error: "Please agree to the Privacy Policy and Terms of Service to continue." };
  }

  const allowed = await checkRateLimit(`clinic-invite-signup:${invite.email}`, 5, 15 * 60, { failClosed: true });
  if (!allowed) return { error: "Too many attempts. Please try again in a few minutes." };

  const role = roleForNewAccount(invite.kind);
  const admin = createAdminClient();
  // Confirmed straight away: the link was emailed to this address, so
  // holding it shows the person controls the inbox. The signup trigger
  // (0029) only accepts parent/therapist from metadata, so a clinic manager
  // account is set to 'clinic' just below, here on the server.
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: invite.email,
    password,
    email_confirm: true,
    user_metadata: { role: role === "therapist" ? "therapist" : "parent", full_name: fullName },
  });
  if (createError || !created.user) {
    const exists = createError?.code === "email_exists" || /already/i.test(createError?.message ?? "");
    return {
      error: exists
        ? "There's already a Hayven account for this email. Sign in to accept the invite."
        : "We couldn't create your account. Please try again.",
    };
  }
  const userId = created.user.id;

  const { error: profileError } = await admin
    .from("users")
    .update({ role, terms_accepted_at: new Date().toISOString(), full_name: fullName })
    .eq("id", userId);
  if (profileError) {
    console.error("clinic invite signup: users update failed", userId, profileError.message);
    return { error: "Your account was created but couldn't be finished. Please contact Hayven." };
  }

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email: invite.email, password });
  if (signInError) return { error: "Your account is ready. Please sign in to accept the invite." };

  let next: string;
  try {
    next = await applyInvite(admin, invite, userId, role);
  } catch (err) {
    console.error("createAccountAndAcceptInvite: apply failed", invite.id, err);
    return { error: "Your account is ready, but joining the clinic failed. Open the invite link again to retry." };
  }
  redirect(next);
}
