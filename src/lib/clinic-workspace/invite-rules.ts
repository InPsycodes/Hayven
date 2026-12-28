import { createHash, randomBytes } from "node:crypto";

import type { UserRole } from "@/data/types";

/** How long an emailed invite link works. */
export const INVITE_TTL_DAYS = 14;

/** A new invite token for the emailed link: 32 random bytes, URL-safe. */
export function generateInviteToken(): string {
  return randomBytes(32).toString("base64url");
}

/** What's stored: the token itself never is. */
export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** A token as it could have come from generateInviteToken, so junk never reaches the database. */
export function looksLikeInviteToken(raw: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(raw);
}

export function normaliseEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isPlausibleEmail(email: string): boolean {
  return email.length >= 3 && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export type InviteKind = "therapist" | "supervisor" | "owner";

export function inviteKind(invite: { is_owner: boolean; is_supervisor: boolean }): InviteKind {
  if (invite.is_owner) return "owner";
  return invite.is_supervisor ? "supervisor" : "therapist";
}

export const INVITE_KIND_LABEL: Record<InviteKind, string> = {
  therapist: "Therapist",
  supervisor: "Therapist and supervisor",
  owner: "Owner or manager",
};

/**
 * Can an existing account with this role accept this kind of invite?
 *
 * Therapists and supervisors must be therapist accounts: supervision and
 * children's care need a therapist profile. An owner can be a therapist who
 * runs the clinic, or a 'clinic' account (an owner or manager who isn't a
 * therapist). Parents and admins can't join a clinic with that account.
 */
export function canAcceptWithRole(kind: InviteKind, role: UserRole): { ok: true } | { ok: false; error: string } {
  if (kind === "owner") {
    if (role === "therapist" || role === "clinic") return { ok: true };
  } else if (role === "therapist") {
    return { ok: true };
  }
  if (role === "parent") {
    return {
      ok: false,
      error: "This email belongs to a parent account on Hayven. Ask the clinic to send the invite to a different email address.",
    };
  }
  if (role === "clinic") {
    return {
      ok: false,
      error: "This email belongs to a clinic manager account, which can't see children. Ask the clinic to invite you with the email you use as a therapist.",
    };
  }
  return { ok: false, error: "This account can't join a clinic. Ask the clinic to send the invite to a different email address." };
}

/** The account type a brand-new account made from this invite gets. */
export function roleForNewAccount(kind: InviteKind): "therapist" | "clinic" {
  return kind === "owner" ? "clinic" : "therapist";
}

/**
 * Supabase's password policy on this project: at least 8 characters with a
 * lower-case letter, an upper-case letter and a digit.
 */
export function passwordProblem(password: string): string | null {
  if (password.length < 8) return "Use at least 8 characters.";
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return "Use upper- and lower-case letters and at least one number.";
  }
  return null;
}
