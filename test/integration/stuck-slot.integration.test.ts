import { describe, it, expect, afterEach } from "vitest";

import {
  createTestParent,
  createTestChild,
  createTestTherapist,
  createTestSlot,
  signInAs,
  signOut,
  cleanupAll,
  testAdminClient,
  trackForCleanup,
} from "./helpers";
import { createPendingBooking } from "@/lib/booking/actions";
import { getRealAvailabilityForTherapist } from "@/lib/therapist/queries";

const admin = testAdminClient;
const HOUR_AGO = () => new Date(Date.now() - 60 * 60 * 1000).toISOString();

afterEach(async () => {
  signOut();
  await cleanupAll();
});

async function setup() {
  const parent = await createTestParent();
  const child = await createTestChild(parent.userId);
  const therapist = await createTestTherapist();
  const slot = await createTestSlot(therapist.therapistProfileId);
  return { parent, child, therapist, slot };
}

async function slotState(slotId: string) {
  const { data } = await admin.from("availability_slots").select("is_booked, held_at").eq("id", slotId).single();
  return data!;
}

/**
 * F-13 (audit 2026-10-29): a slot claimed with no booking behind it -- the
 * claim's response was lost, or the booking insert never ran -- used to stay
 * unbookable forever. Migration 0117 + releaseStuckSlots free it safely.
 */
describe("stuck slots (F-13)", () => {
  it("a new hold stamps when the slot was claimed", async () => {
    const { parent, child, therapist, slot } = await setup();
    await signInAs(parent);
    const hold = await createPendingBooking({
      childId: child.id,
      therapistId: therapist.therapistProfileId,
      slotId: slot.id,
      sessionType: "virtual",
    });
    if (!hold.ok) throw new Error(hold.error);
    trackForCleanup("bookings", hold.bookingId);
    const state = await slotState(slot.id);
    expect(state.is_booked).toBe(true);
    expect(state.held_at).not.toBeNull();
  });

  it("frees a slot claimed over 30 minutes ago with no booking", async () => {
    const { parent, therapist, slot } = await setup();
    await admin.from("availability_slots").update({ is_booked: true, held_at: HOUR_AGO() }).eq("id", slot.id);

    await signInAs(parent);
    const slots = await getRealAvailabilityForTherapist(therapist.therapistProfileId);

    expect(slots.find((s) => s.id === slot.id)?.isBooked).toBe(false);
    expect(await slotState(slot.id)).toEqual({ is_booked: false, held_at: null });
  });

  it("leaves a fresh claim alone, even with no booking yet", async () => {
    const { parent, therapist, slot } = await setup();
    await admin
      .from("availability_slots")
      .update({ is_booked: true, held_at: new Date().toISOString() })
      .eq("id", slot.id);

    await signInAs(parent);
    await getRealAvailabilityForTherapist(therapist.therapistProfileId);

    expect((await slotState(slot.id)).is_booked).toBe(true);
  });

  it("never frees an old claim that a booking still keeps", async () => {
    const { parent, child, therapist, slot } = await setup();
    await signInAs(parent);
    const hold = await createPendingBooking({
      childId: child.id,
      therapistId: therapist.therapistProfileId,
      slotId: slot.id,
      sessionType: "virtual",
    });
    if (!hold.ok) throw new Error(hold.error);
    trackForCleanup("bookings", hold.bookingId);
    await admin.from("bookings").update({ status: "confirmed", expires_at: null }).eq("id", hold.bookingId);
    await admin.from("availability_slots").update({ held_at: HOUR_AGO() }).eq("id", slot.id);

    await getRealAvailabilityForTherapist(therapist.therapistProfileId);

    expect((await slotState(slot.id)).is_booked).toBe(true);
  });

  it("the database refuses a second active booking on the same slot", async () => {
    const { parent, child, therapist, slot } = await setup();
    await signInAs(parent);
    const hold = await createPendingBooking({
      childId: child.id,
      therapistId: therapist.therapistProfileId,
      slotId: slot.id,
      sessionType: "virtual",
    });
    if (!hold.ok) throw new Error(hold.error);
    trackForCleanup("bookings", hold.bookingId);

    const { data, error } = await admin
      .from("bookings")
      .insert({
        parent_id: parent.userId,
        child_id: child.id,
        therapist_id: therapist.therapistProfileId,
        availability_slot_id: slot.id,
        status: "pending_payment",
        session_type: "virtual",
      })
      .select("id")
      .maybeSingle();
    if (data) trackForCleanup("bookings", data.id);

    expect(error?.code).toBe("23505");
  });
});
