"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

import { getSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit/check";

export type ActionResult = { ok: true } | { ok: false; error: string };

const STATUSES = ["new", "shortlisted", "used", "dismissed"] as const;

/**
 * A parent suggests a belief for Myth Debugged to investigate. Public and
 * anonymous: nothing about the sender is stored, and the text goes into a
 * table only admins can read (0119). Throttled per client IP so the inbox
 * can't be flooded; Vercel sets x-forwarded-for itself, as in
 * finalizeFromTransaction.
 */
export async function submitMythSuggestion(text: string): Promise<ActionResult> {
  const body = typeof text === "string" ? text.trim().replace(/\s+/g, " ") : "";
  if (body.length < 5) return { ok: false, error: "Tell us a little more about the belief." };
  if (body.length > 500) return { ok: false, error: "Please keep it under 500 characters." };

  const forwarded = (await headers()).get("x-forwarded-for") ?? "";
  const ip = forwarded.split(",")[0]?.trim() || "unknown";
  if (!(await checkRateLimit(`myth-suggestion:${ip}`, 5, 60 * 60))) {
    return { ok: false, error: "Thanks, we've had a few from you already. Try again in an hour." };
  }

  const { error } = await createAdminClient().from("myth_suggestions").insert({ body });
  if (error) return { ok: false, error: "We couldn't send that just now. Please try again." };
  revalidatePath("/admin/learning/myths");
  return { ok: true };
}

/** Admin triage of a suggestion. */
export async function setMythSuggestionStatus(id: string, status: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session || session.role !== "admin") return { ok: false, error: "Not authorized." };
  if (!(STATUSES as readonly string[]).includes(status)) return { ok: false, error: "Invalid status." };

  const { error } = await createAdminClient().from("myth_suggestions").update({ status }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/learning/myths");
  return { ok: true };
}
