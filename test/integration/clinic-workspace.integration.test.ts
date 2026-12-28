import { describe, it, expect, afterEach } from "vitest";

import {
  createTestParent,
  createTestChild,
  createTestTherapist,
  signInAs,
  signOut,
  cleanupAll,
  testAdminClient,
  trackForCleanup,
} from "./helpers";
import { publishReport } from "@/lib/reports/actions";

// Migration 0121: clinic-scoped supervision. A supervisor a clinic names
// reaches only care that belongs to that clinic, never the supervised
// therapist's private clients. A supervision a Hayven admin grants
// platform-wide (clinic_id null) is unchanged. Needs 0121 applied to the
// throwaway project.

const admin = testAdminClient;

afterEach(async () => {
  signOut();
  await cleanupAll();
});

async function createClinic(): Promise<string> {
  const { data, error } = await admin.from("clinics").insert({ name: "Test Clinic" }).select("id").single();
  if (error || !data) throw new Error(`clinic fixture failed: ${error?.message}`);
  trackForCleanup("clinics", data.id);
  return data.id;
}

async function assign(childId: string, therapistProfileId: string, clinicId: string | null): Promise<string> {
  const { data, error } = await admin
    .from("therapist_child_assignments")
    .insert({ child_id: childId, therapist_id: therapistProfileId, status: "active", clinic_id: clinicId })
    .select("id, clinic_id")
    .single();
  if (error || !data) throw new Error(`assignment fixture failed: ${error?.message}`);
  trackForCleanup("therapist_child_assignments", data.id);
  return data.id;
}

async function supervise(supervisorUserId: string, therapistProfileId: string, clinicId: string | null): Promise<void> {
  const { data, error } = await admin
    .from("supervisor_assignments")
    .insert({ supervisor_id: supervisorUserId, therapist_id: therapistProfileId, clinic_id: clinicId })
    .select("id")
    .single();
  if (error || !data) throw new Error(`supervision fixture failed: ${error?.message}`);
  trackForCleanup("supervisor_assignments", data.id);
}

async function join(clinicId: string, userId: string, flags: { is_owner?: boolean; is_supervisor?: boolean } = {}) {
  const { data, error } = await admin
    .from("clinic_members")
    .insert({ clinic_id: clinicId, user_id: userId, ...flags })
    .select("id")
    .single();
  if (error || !data) throw new Error(`membership fixture failed: ${error?.message}`);
  trackForCleanup("clinic_members", data.id);
}

/** One therapist with a clinic child and a private child, the clinic id, and both children. */
async function clinicAndPrivateCare() {
  const clinicId = await createClinic();
  const parent = await createTestParent();
  const clinicChild = await createTestChild(parent.userId);
  const privateChild = await createTestChild(parent.userId);
  const therapist = await createTestTherapist();
  await join(clinicId, therapist.userId);
  await assign(clinicChild.id, therapist.therapistProfileId, clinicId);
  await assign(privateChild.id, therapist.therapistProfileId, null);
  return { clinicId, parent, clinicChild, privateChild, therapist };
}

describe("0121: clinic-scoped supervision", () => {
  it("a clinic supervisor reads the clinic's child but not the therapist's private client", async () => {
    const { clinicId, clinicChild, privateChild, therapist } = await clinicAndPrivateCare();
    const supervisor = await createTestTherapist();
    await join(clinicId, supervisor.userId, { is_supervisor: true });
    await supervise(supervisor.userId, therapist.therapistProfileId, clinicId);

    const client = await signInAs(supervisor);
    const { data: children } = await client.from("children").select("id").in("id", [clinicChild.id, privateChild.id]);
    expect((children ?? []).map((c: { id: string }) => c.id)).toEqual([clinicChild.id]);

    const { data: rows } = await client
      .from("therapist_child_assignments")
      .select("child_id")
      .eq("therapist_id", therapist.therapistProfileId);
    expect((rows ?? []).map((r: { child_id: string }) => r.child_id)).toEqual([clinicChild.id]);
  });

  it("a platform-wide supervisor still reads every child of the therapist", async () => {
    const { clinicChild, privateChild, therapist } = await clinicAndPrivateCare();
    const supervisor = await createTestTherapist();
    await admin.from("users").update({ is_supervisor: true }).eq("id", supervisor.userId);
    await supervise(supervisor.userId, therapist.therapistProfileId, null);

    const client = await signInAs(supervisor);
    const { data: children } = await client.from("children").select("id").in("id", [clinicChild.id, privateChild.id]);
    expect(new Set((children ?? []).map((c: { id: string }) => c.id))).toEqual(new Set([clinicChild.id, privateChild.id]));
  });

  it("a clinic supervisor can't create assignments, so can't pull a child into the clinic", async () => {
    const { clinicId, therapist } = await clinicAndPrivateCare();
    const supervisor = await createTestTherapist();
    await join(clinicId, supervisor.userId, { is_supervisor: true });
    await supervise(supervisor.userId, therapist.therapistProfileId, clinicId);
    const otherParent = await createTestParent();
    const otherChild = await createTestChild(otherParent.userId);

    const client = await signInAs(supervisor);
    const { error } = await client
      .from("therapist_child_assignments")
      .insert({ child_id: otherChild.id, therapist_id: therapist.therapistProfileId, clinic_id: clinicId });
    expect(error).not.toBeNull();
  });

  it("no API caller can move care into a clinic, and inserts take the therapist's payout clinic", async () => {
    const clinicId = await createClinic();
    const parent = await createTestParent();
    const child = await createTestChild(parent.userId);
    const therapist = await createTestTherapist();
    const assignmentId = await assign(child.id, therapist.therapistProfileId, null);

    const supervisor = await createTestTherapist();
    await admin.from("users").update({ is_supervisor: true }).eq("id", supervisor.userId);
    await supervise(supervisor.userId, therapist.therapistProfileId, null);
    const client = await signInAs(supervisor);
    const { error } = await client.from("therapist_child_assignments").update({ clinic_id: clinicId }).eq("id", assignmentId);
    expect(error).not.toBeNull();
    const { data: after } = await admin.from("therapist_child_assignments").select("clinic_id").eq("id", assignmentId).single();
    expect(after?.clinic_id).toBeNull();

    // With a payout clinic set, a new row is tagged with it automatically.
    await admin.from("therapist_profiles").update({ clinic_id: clinicId }).eq("id", therapist.therapistProfileId);
    const secondChild = await createTestChild(parent.userId);
    const { data: tagged } = await admin
      .from("therapist_child_assignments")
      .insert({ child_id: secondChild.id, therapist_id: therapist.therapistProfileId, status: "active" })
      .select("id, clinic_id")
      .single();
    trackForCleanup("therapist_child_assignments", tagged!.id);
    expect(tagged?.clinic_id).toBe(clinicId);
    await admin.from("therapist_profiles").update({ clinic_id: null }).eq("id", therapist.therapistProfileId);
  });

  it("reports go to the clinic supervisor only for the clinic's children", async () => {
    const { clinicId, clinicChild, privateChild, therapist } = await clinicAndPrivateCare();
    const supervisor = await createTestTherapist();
    await join(clinicId, supervisor.userId, { is_supervisor: true });
    await supervise(supervisor.userId, therapist.therapistProfileId, clinicId);

    async function draftReport(childId: string): Promise<string> {
      const { data: s } = await admin
        .from("therapy_sessions")
        .insert({ child_id: childId, therapist_id: therapist.therapistProfileId, status: "complete" })
        .select("id")
        .single();
      trackForCleanup("therapy_sessions", s!.id);
      const { data: r } = await admin
        .from("reports")
        .insert({ session_id: s!.id, status: "draft", therapist_body: { sections: [] }, parent_body: { sections: [] } })
        .select("id")
        .single();
      trackForCleanup("reports", r!.id);
      return r!.id;
    }
    const clinicReport = await draftReport(clinicChild.id);
    const privateReport = await draftReport(privateChild.id);

    await signInAs(therapist);
    expect(await publishReport(clinicReport)).toEqual({ ok: true, pendingApproval: true });
    const privateResult = await publishReport(privateReport);
    expect(privateResult.ok).toBe(true);
    expect("pendingApproval" in privateResult && privateResult.pendingApproval).toBeFalsy();
  });
});

describe("0121: clinic membership and invites tables", () => {
  it("a member sees only their own memberships, and nobody reads invites through the API", async () => {
    const clinicId = await createClinic();
    const a = await createTestTherapist();
    const b = await createTestTherapist();
    await join(clinicId, a.userId, { is_owner: true });
    await join(clinicId, b.userId);
    const { data: invite } = await admin
      .from("clinic_invites")
      .insert({ clinic_id: clinicId, email: "someone@hayven.test", token_hash: `test-${Date.now()}`, expires_at: new Date(Date.now() + 86_400_000).toISOString() })
      .select("id")
      .single();
    trackForCleanup("clinic_invites", invite!.id);

    const client = await signInAs(a);
    const { data: members } = await client.from("clinic_members").select("user_id").eq("clinic_id", clinicId);
    expect((members ?? []).map((m: { user_id: string }) => m.user_id)).toEqual([a.userId]);

    const { data: invites, error } = await client.from("clinic_invites").select("id");
    expect(error !== null || (invites ?? []).length === 0).toBe(true);

    const { error: writeError } = await client.from("clinic_members").update({ is_owner: true }).eq("user_id", b.userId);
    const { data: bRow } = await admin.from("clinic_members").select("is_owner").eq("clinic_id", clinicId).eq("user_id", b.userId).single();
    expect(writeError !== null || bRow?.is_owner === false).toBe(true);
    expect(bRow?.is_owner).toBe(false);
  });
});
