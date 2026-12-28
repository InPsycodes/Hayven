import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { AppSession } from "@/lib/auth/session";

export type AuditAction =
  | "session_note.create"
  | "goal.create"
  | "goal.update_status"
  | "target_behaviour.create"
  | "target_behaviour.toggle_active"
  | "skill.create"
  | "skill.toggle_active"
  | "report.generate"
  | "report.save"
  | "report.save_parent"
  | "clinic.create"
  | "clinic.update_terms"
  | "clinic.update_bank"
  | "clinic.add_therapist"
  | "clinic.remove_therapist"
  | "clinic.invite"
  | "clinic.invite_resend"
  | "clinic.invite_revoke"
  | "clinic.invite_accept"
  | "clinic.member_supervisor_role"
  | "clinic.member_supervisor_assign"
  | "clinic.member_remove"
  | "report.publish"
  | "report.download"
  | "report.submit_for_approval"
  | "report.approve_and_publish"
  | "verification.decide"
  | "assignment.therapist_child.create"
  | "assignment.therapist_child.end"
  | "assignment.therapist_child.renew"
  | "assignment.supervisor_therapist.create"
  | "assignment.supervisor_therapist.end"
  | "account_deletion_request.submit"
  | "account_deletion_request.review"
  | "booking.cancel"
  | "booking.reschedule"
  | "payment.refund_initiated"
  | "booking.no_show"
  | "booking.no_show_undo"
  | "dispute.open"
  | "dispute.resolve"
  | "payout.run"
  | "payout.manual"
  | "payout.export"
  | "booking.set_meeting_link"
  | "payment.mark_refunded"
  | "report_phrase.add"
  | "report_phrase.delete"
  | "support_request.submit"
  | "support_request.resolve"
  | "account.suspend"
  | "account.reactivate"
  | "account.reset_password"
  | "account.change_password"
  | "account.purge_personal_data"
  | "account.offboard"
  | "account.grant_supervisor"
  | "account.revoke_supervisor"
  | "supervisor_request.submit"
  | "supervisor_request.approved"
  | "supervisor_request.denied"
  | "learning_article.create"
  | "learning_article.update"
  | "learning_article.publish"
  | "learning_article.unpublish"
  | "learning_article.delete"
  | "learning_category.create"
  | "learning_category.delete"
  | "intake_form.save"
  | "intake_form.consent"
  | "learning_course.create"
  | "learning_course.update"
  | "learning_course.publish"
  | "learning_course.unpublish"
  | "learning_course.delete"
  | "learning_lesson.create"
  | "learning_lesson.update"
  | "learning_lesson.delete"
  | "learning_path.create"
  | "learning_path.update"
  | "learning_path.publish"
  | "learning_path.unpublish"
  | "learning_path.delete"
  | "learning_path.step_add"
  | "learning_path.step_remove"
  | "review.submit"
  | "review.delete"
  | "referral.status_update"
  | "safeguarding_concern.raise"
  | "safeguarding_concern.auto_flag"
  | "safeguarding_concern.update"
  | "credential.insurance_upload"
  | "therapist_agreement.accept"
  | "waitlist.notify"
  | "therapist_waitlist.update"
  | "therapist_waitlist.invite"
  | "therapist_waitlist.export"
  | "auth.sign_in"
  | "auth.mfa_enrolled"
  | "auth.mfa_disabled";

/**
 * Fire-and-forget: a logging failure must never roll back a clinical write
 * that already succeeded. audit_log has no `authenticated` grant at all, so
 * this always goes through the service-role client.
 */
export async function logAuditEvent(params: {
  // Only the id and role are read, so those are all that's required. A full
  // AppSession still fits (every existing caller passes one); sign-in just
  // can't supply one, since it's logged before a completed session exists.
  actor: Pick<AppSession, "userId" | "role"> & Partial<AppSession>;
  action: AuditAction;
  entityType: string;
  entityId?: string;
  childId?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    const admin = createAdminClient();
    const { error } = await admin.from("audit_log").insert({
      actor_id: params.actor.userId,
      actor_role: params.actor.role,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      child_id: params.childId ?? null,
      metadata: params.metadata ?? null,
    });
    if (error) console.error("audit log insert failed", params.action, error.message);
  } catch (err) {
    console.error("audit log insert threw", params.action, err);
  }
}
