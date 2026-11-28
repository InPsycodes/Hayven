import "server-only";

import type { createAdminClient } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdminClient>;

/** Twice the 15-minute payment hold: a claim older than this with no booking behind it is stuck. */
export const STUCK_SLOT_AFTER_MS = 30 * 60 * 1000;

/** Bookings that keep a slot taken. Cancelled ones have already released theirs. */
const SLOT_KEEPING_STATUSES = ["pending_payment", "confirmed", "completed", "no_show"];

/**
 * Atomically claims a free slot (is_booked false -> true) and stamps when,
 * so releaseStuckSlots can tell a fresh claim from an abandoned one (F-13).
 * The one place a slot is claimed: new holds, reschedules and late-payment
 * reclaims all go through here. Before migration 0117 there is no held_at
 * column (Postgres 42703), so the claim is retried without the stamp.
 */
export async function claimSlot(admin: Admin, slotId: string) {
  const claim = (stamp: boolean) =>
    admin
      .from("availability_slots")
      .update(stamp ? { is_booked: true, held_at: new Date().toISOString() } : { is_booked: true })
      .eq("id", slotId)
      .eq("is_booked", false)
      .select("id")
      .maybeSingle();
  const result = await claim(true);
  return result.error?.code === "42703" ? claim(false) : result;
}

/**
 * Frees this therapist's slots that were claimed over 30 minutes ago and
 * have no booking keeping them -- the claim's response was lost, or the
 * booking insert never happened. Runs alongside releaseExpiredHolds when
 * availability is read. Each release is conditional on held_at being
 * unchanged, so a slot re-claimed in between is left alone; and the unique
 * index from 0117 means freeing a slot can never lead to two active
 * bookings on it. Does nothing before 0117 (no held_at column).
 */
export async function releaseStuckSlots(admin: Admin, therapistId: string): Promise<number> {
  const cutoff = new Date(Date.now() - STUCK_SLOT_AFTER_MS).toISOString();
  const { data: claimed, error } = await admin
    .from("availability_slots")
    .select("id, held_at")
    .eq("therapist_id", therapistId)
    .eq("is_booked", true)
    .lt("held_at", cutoff);
  if (error || !claimed || claimed.length === 0) return 0;

  const { data: kept } = await admin
    .from("bookings")
    .select("availability_slot_id")
    .in(
      "availability_slot_id",
      claimed.map((s) => s.id)
    )
    .in("status", SLOT_KEEPING_STATUSES);
  const keptIds = new Set((kept ?? []).map((b) => b.availability_slot_id));

  let released = 0;
  for (const slot of claimed) {
    if (keptIds.has(slot.id)) continue;
    const { data } = await admin
      .from("availability_slots")
      .update({ is_booked: false, held_at: null })
      .eq("id", slot.id)
      .eq("is_booked", true)
      .eq("held_at", slot.held_at)
      .select("id")
      .maybeSingle();
    if (data) released++;
  }
  if (released > 0) console.warn(`releaseStuckSlots: freed ${released} stuck slot(s) for therapist ${therapistId}`);
  return released;
}
