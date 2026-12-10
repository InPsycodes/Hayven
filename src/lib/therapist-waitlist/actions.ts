"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

import { createAdminClient } from "@/lib/supabase/admin";
import { getSession } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit/log";
import { checkRateLimit } from "@/lib/rate-limit/check";
import { sendEmail, renderNotificationEmail } from "@/lib/email/send";
import { SITE_URL } from "@/lib/seo/metadata";
import { emailFormatError } from "@/lib/validation/email";
import {
  isOneOf,
  NIGERIAN_STATES,
  normalizePhone,
  PROFESSIONS,
  SESSION_MODES,
  WAITLIST_BODIES,
  WAITLIST_STATUSES,
  YEARS,
  type WaitlistStatus,
} from "./options";

export interface JoinWaitlistState {
  ok?: boolean;
  error?: string;
  fieldErrors?: Partial<Record<JoinField, string>>;
  /** What was typed, so a failed submit doesn't empty the form. */
  values?: Partial<Record<JoinField, string>>;
}

type JoinField =
  | "fullName"
  | "email"
  | "phone"
  | "profession"
  | "body"
  | "state"
  | "years"
  | "mode"
  | "referredBy"
  | "consent";

const ADMIN_PATH = "/admin/therapist-waitlist";

/**
 * The public /join form (migration 0120). Rate-limited per IP and per
 * address. Joining twice with the same email is a silent success, and the
 * reply never says whether an address was already on the list. The
 * confirmation email only goes out for a new row, so the form can't be used
 * to send someone repeated mail.
 */
export async function joinTherapistWaitlist(_prev: JoinWaitlistState, formData: FormData): Promise<JoinWaitlistState> {
  const text = (key: string, max: number) => {
    const v = formData.get(key);
    return typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "";
  };

  // Hidden from people; bots that fill every field get a quiet success.
  if (text("website", 200)) return { ok: true };

  const values = {
    fullName: text("fullName", 120),
    email: text("email", 254).toLowerCase(),
    phone: text("phone", 30),
    profession: text("profession", 40),
    body: text("body", 40),
    state: text("state", 40),
    years: text("years", 20),
    mode: text("mode", 20),
    referredBy: text("referredBy", 200),
  };
  const consent = formData.get("consent") === "on";

  const fieldErrors: JoinWaitlistState["fieldErrors"] = {};
  if (values.fullName.length < 2) fieldErrors.fullName = "Please enter your full name.";
  const emailError = values.email ? emailFormatError(values.email) : "Please enter your email address.";
  if (emailError) fieldErrors.email = emailError;
  const phone = normalizePhone(values.phone);
  if (!phone) fieldErrors.phone = "Please enter a phone number we can reach on WhatsApp, like 0803 000 0000.";
  if (!isOneOf(PROFESSIONS, values.profession)) fieldErrors.profession = "Please choose what you practise.";
  if (!isOneOf(WAITLIST_BODIES, values.body)) fieldErrors.body = "Please choose your professional body.";
  if (!(NIGERIAN_STATES as readonly string[]).includes(values.state)) fieldErrors.state = "Please choose your state.";
  if (!isOneOf(YEARS, values.years)) fieldErrors.years = "Please choose how long you have practised.";
  if (!isOneOf(SESSION_MODES, values.mode)) fieldErrors.mode = "Please choose how you would see families.";
  if (!consent) fieldErrors.consent = "Please tick this so we can contact you about joining.";
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors, values };

  const forwarded = (await headers()).get("x-forwarded-for") ?? "";
  const ip = forwarded.split(",")[0]?.trim() || "unknown";
  const allowed =
    (await checkRateLimit(`therapist-waitlist-ip:${ip}`, 10, 60 * 60)) &&
    (await checkRateLimit(`therapist-waitlist:${values.email}`, 3, 60 * 60));
  if (!allowed) return { error: "Please try again in a little while.", values };

  const { data: inserted, error } = await createAdminClient()
    .from("therapist_waitlist")
    .upsert(
      {
        full_name: values.fullName,
        email: values.email,
        phone,
        profession: values.profession,
        professional_body: values.body,
        state: values.state,
        years_in_practice: values.years,
        session_mode: values.mode,
        referred_by: values.referredBy || null,
        consent_at: new Date().toISOString(),
      },
      { onConflict: "email", ignoreDuplicates: true }
    )
    .select("id");
  if (error) {
    console.error("therapist waitlist insert failed", error.message);
    return { error: "We couldn't save that just now. Please try again.", values };
  }

  if (inserted && inserted.length > 0) {
    const firstName = values.fullName.split(" ")[0];
    await sendEmail({
      to: values.email,
      subject: "You're on the Hayven therapist waiting list",
      html: renderNotificationEmail(
        "You're on the waiting list",
        `Thank you, ${firstName}. You're on the Hayven therapist waiting list.\n\nWe're bringing therapists on in small groups so each one is checked properly before families see them. When your group opens, we'll message you on WhatsApp and email you a link to apply.\n\nIt helps to have these ready: your licence or registration certificate, your membership number, and proof of professional indemnity insurance.\n\nIf you'd like to come off the list, email hayvenmind@gmail.com and we'll remove you.`,
        {
          actionUrl: `${SITE_URL}/for-therapists`,
          actionLabel: "How Hayven works for therapists",
          footerNote: "You're receiving this because you joined the Hayven therapist waiting list.",
        }
      ),
    });
    revalidatePath(ADMIN_PATH);
  }
  return { ok: true };
}

export type WaitlistActionResult = { ok: true } | { ok: false; error: string };

async function requireAdmin() {
  const session = await getSession();
  return session && session.role === "admin" ? session : null;
}

/** Admin: move a row between New, Contacted, Invited and Not now. */
export async function setTherapistWaitlistStatus(id: string, status: WaitlistStatus): Promise<WaitlistActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorized." };
  if (!isOneOf(WAITLIST_STATUSES, status)) return { ok: false, error: "Invalid status." };

  const now = new Date().toISOString();
  const patch: Record<string, string> = { status, updated_at: now };
  if (status === "contacted") patch.contacted_at = now;

  const { error } = await createAdminClient().from("therapist_waitlist").update(patch).eq("id", id);
  if (error) return { ok: false, error: error.message };
  await logAuditEvent({
    actor: session,
    action: "therapist_waitlist.update",
    entityType: "therapist_waitlist",
    entityId: id,
    metadata: { status },
  });
  revalidatePath(ADMIN_PATH);
  return { ok: true };
}

/** Admin: the team's private notes on a row ("Called 8 Dec, wants a January start"). */
export async function saveTherapistWaitlistNotes(id: string, notes: string): Promise<WaitlistActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorized." };
  const clean = typeof notes === "string" ? notes.trim().slice(0, 2000) : "";

  const { error } = await createAdminClient()
    .from("therapist_waitlist")
    .update({ notes: clean || null, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath(ADMIN_PATH);
  return { ok: true };
}

/**
 * Admin: email the therapist the link to apply, and mark the row Invited.
 * Can be pressed again to resend.
 */
export async function sendTherapistInvite(id: string): Promise<WaitlistActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorized." };

  const admin = createAdminClient();
  const { data: row, error: readError } = await admin
    .from("therapist_waitlist")
    .select("full_name, email")
    .eq("id", id)
    .maybeSingle();
  if (readError || !row) return { ok: false, error: readError?.message ?? "Not found." };

  const firstName = row.full_name.split(" ")[0];
  await sendEmail({
    to: row.email,
    subject: "Your place on Hayven is open",
    html: renderNotificationEmail(
      "Your place on Hayven is open",
      `Hello ${firstName},\n\nThank you for waiting. Your place on Hayven is now open, and you can apply whenever you're ready.\n\nTo apply, you'll create an account with this email address, then upload your licence or registration certificate, your membership number and proof of insurance. We confirm your licence and membership before families can see your profile.\n\nIf you have any questions, email hayvenmind@gmail.com.`,
      {
        actionUrl: `${SITE_URL}/signup?role=therapist`,
        actionLabel: "Apply to join Hayven",
        footerNote: "You're receiving this because you joined the Hayven therapist waiting list.",
      }
    ),
  });

  const now = new Date().toISOString();
  const { error } = await admin
    .from("therapist_waitlist")
    .update({ status: "invited", invited_at: now, updated_at: now })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  await logAuditEvent({
    actor: session,
    action: "therapist_waitlist.invite",
    entityType: "therapist_waitlist",
    entityId: id,
  });
  revalidatePath(ADMIN_PATH);
  return { ok: true };
}
