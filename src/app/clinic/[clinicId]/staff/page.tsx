import type { Metadata } from "next";

import { CareShell } from "@/components/care/care-shell";
import { requireClinicOwner } from "@/lib/clinic-workspace/access";
import { getClinicWorkspace, type ClinicMemberRow } from "@/lib/clinic-workspace/queries";
import {
  inviteToClinic,
  removeClinicMember,
  resendClinicInvite,
  revokeClinicInvite,
  setClinicSupervisorRole,
  setTherapistSupervisor,
} from "@/lib/clinic-workspace/actions";
import { INVITE_KIND_LABEL } from "@/lib/clinic-workspace/invite-rules";
import { formatShortDate } from "@/data/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Staff" };

const FIELD =
  "h-11 w-full rounded-lg border border-care-line bg-care-bg px-3 text-sm text-care-ink focus-visible:outline-2 focus-visible:outline-care-accent";
const SOLID_BUTTON =
  "inline-flex min-h-11 items-center justify-center rounded-lg bg-care-accent-deep px-4 text-[13px] font-semibold text-white hover:bg-care-accent-deep/85";
const GHOST_BUTTON =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-care-line px-3.5 text-[13px] font-medium text-care-ink hover:bg-care-raised";
const TEXT_BUTTON = "min-h-11 px-1 text-[13px] text-care-accent-bright hover:text-care-ink";

function roleLabel(m: ClinicMemberRow): string {
  const parts: string[] = [];
  if (m.isOwner) parts.push(m.isTherapist ? "Owner" : "Owner or manager");
  if (m.isTherapist) parts.push(m.isSupervisor ? "Therapist, supervisor" : "Therapist");
  return parts.join(", ");
}

const VERIFICATION: Record<ClinicMemberRow["verification"], { label: string; tone: string }> = {
  verified: { label: "Verified", tone: "bg-care-sage/15 text-care-sage-bright" },
  pending: { label: "Being verified", tone: "bg-care-amber/15 text-care-amber" },
  not_started: { label: "Hasn't finished signing up", tone: "bg-care-line text-care-ink-soft" },
  rejected: { label: "Not approved", tone: "bg-care-line text-care-ink-soft" },
};

export default async function ClinicStaffPage({
  params,
  searchParams,
}: {
  params: Promise<{ clinicId: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const [{ clinicId }, { error, saved }] = await Promise.all([params, searchParams]);
  const { session } = await requireClinicOwner(clinicId);
  const ws = await getClinicWorkspace(clinicId);
  if (!ws) {
    return (
      <CareShell>
        <p className="mt-8 rounded-2xl border border-care-line/60 bg-care-surface p-5 text-sm text-care-ink-soft">
          The clinic workspace isn&apos;t ready yet. Please try again shortly.
        </p>
      </CareShell>
    );
  }

  const supervisors = ws.members.filter((m) => m.isSupervisor && m.isTherapist);

  return (
    <CareShell>
      <header className="flex flex-col gap-1 py-3">
        <h1 className="font-heading text-2xl text-care-ink lg:text-[28px]">Staff</h1>
        <p className="text-[13px] text-care-ink-faint">
          Invite therapists by email. Anyone already on Hayven keeps their account and their own practice.
        </p>
      </header>

      {saved && (
        <p role="status" className="mt-2 rounded-xl bg-care-sage/15 px-4 py-3 text-sm text-care-sage-bright">
          {saved}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 rounded-xl bg-care-amber/15 px-4 py-3 text-sm text-care-amber">
          {error}
        </p>
      )}

      <section aria-labelledby="invite" className="mt-4 rounded-2xl border border-care-line/60 bg-care-surface p-4">
        <h2 id="invite" className="font-heading text-lg text-care-ink">Invite someone</h2>
        <form action={inviteToClinic.bind(null, ws.id)} className="mt-3 flex flex-wrap items-end gap-3">
          <label className="flex min-w-60 flex-[3] flex-col gap-1.5 text-xs text-care-ink-soft">
            Email
            <input name="email" type="email" required maxLength={254} autoComplete="off" className={FIELD} />
          </label>
          <label className="flex min-w-44 flex-[2] flex-col gap-1.5 text-xs text-care-ink-soft">
            Role
            <select name="kind" defaultValue="therapist" className={FIELD}>
              <option value="therapist">{INVITE_KIND_LABEL.therapist}</option>
              <option value="supervisor">{INVITE_KIND_LABEL.supervisor}</option>
              <option value="owner">Co-owner or manager</option>
            </select>
          </label>
          <label className="flex min-w-44 flex-[2] flex-col gap-1.5 text-xs text-care-ink-soft">
            Supervised by
            <select name="supervisorUserId" defaultValue="" className={FIELD}>
              <option value="">No supervisor yet</option>
              {supervisors.map((s) => (
                <option key={s.userId} value={s.userId}>{s.name}</option>
              ))}
            </select>
          </label>
          <button type="submit" className={SOLID_BUTTON}>Send invite</button>
        </form>
        <p className="mt-3 text-xs text-care-ink-faint">
          Hayven still verifies every therapist before they appear to families. A co-owner or manager sees this
          page and the overview, never children&apos;s records. Links work for 14 days.
        </p>
      </section>

      <section aria-labelledby="team" className="mt-3.5 rounded-2xl border border-care-line/60 bg-care-surface py-4">
        <div className="flex items-baseline justify-between px-4 pb-2">
          <h2 id="team" className="font-heading text-lg text-care-ink">Team</h2>
          <span className="text-xs text-care-ink-faint">{ws.members.length} active</span>
        </div>
        <ul className="flex flex-col">
          {ws.members.map((m) => {
            const isSelf = m.userId === session.userId;
            const v = VERIFICATION[m.verification];
            const supervisorOptions = supervisors.filter((s) => s.userId !== m.userId);
            return (
              <li key={m.memberId} className="flex flex-col gap-3 border-t border-care-line/50 px-4 py-3.5 first:border-t-0">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-sm font-medium text-care-ink">
                      {m.name}
                      {isSelf && <span className="font-normal text-care-ink-faint"> (you)</span>}
                    </span>
                    <span className="break-all text-xs text-care-ink-faint">{m.email}</span>
                    <span className="text-xs text-care-ink-soft">
                      {roleLabel(m)}
                      {m.discipline ? `, ${m.discipline}` : ""}
                    </span>
                  </div>
                  {m.isTherapist && (
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className={cn("rounded-full px-2.5 py-1 font-semibold", v.tone)}>{v.label}</span>
                      <span className="rounded-full bg-care-line px-2.5 py-1 text-care-ink-soft">
                        {m.paidThroughClinic ? "Bookings paid to the clinic" : "Bookings paid to them"}
                      </span>
                    </div>
                  )}
                </div>

                {m.isTherapist && (
                  <div className="flex flex-wrap items-end gap-3">
                    {m.therapistProfileId ? (
                      <form action={setTherapistSupervisor.bind(null, ws.id)} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="memberId" value={m.memberId} />
                        <label className="flex min-w-52 flex-col gap-1.5 text-xs text-care-ink-soft">
                          Supervised by
                          <select name="supervisorUserId" defaultValue={m.supervisorUserId ?? ""} className={FIELD}>
                            <option value="">No supervisor</option>
                            {supervisorOptions.map((s) => (
                              <option key={s.userId} value={s.userId}>{s.name}</option>
                            ))}
                          </select>
                        </label>
                        <button type="submit" className={GHOST_BUTTON}>Save</button>
                      </form>
                    ) : (
                      <p className="text-xs text-care-ink-faint">You can choose a supervisor once they finish signing up.</p>
                    )}
                    <form action={setClinicSupervisorRole.bind(null, ws.id)}>
                      <input type="hidden" name="memberId" value={m.memberId} />
                      <input type="hidden" name="makeSupervisor" value={m.isSupervisor ? "false" : "true"} />
                      <button type="submit" className={GHOST_BUTTON}>
                        {m.isSupervisor ? "Stop supervising" : "Make a supervisor"}
                      </button>
                    </form>
                  </div>
                )}

                {!isSelf && (
                  <details className="group text-xs">
                    <summary className="inline-flex min-h-11 cursor-pointer items-center text-care-ink-faint hover:text-care-ink">
                      Remove from the clinic
                    </summary>
                    <div className="mt-1 flex flex-col gap-2 rounded-xl border border-care-line p-3">
                      <p className="leading-relaxed text-care-ink-soft">
                        {m.name} will lose access to the clinic&apos;s children straight away, and any supervision at
                        the clinic ends. Their Hayven account and their own practice stay theirs.
                        {m.paidThroughClinic ? " Their Hayven bookings stay paid to the clinic until Hayven changes it." : ""}
                      </p>
                      <form action={removeClinicMember.bind(null, ws.id)}>
                        <input type="hidden" name="memberId" value={m.memberId} />
                        <button type="submit" className="inline-flex min-h-11 items-center rounded-lg border border-care-amber/50 px-3.5 text-[13px] font-medium text-care-amber hover:bg-care-amber/10">
                          Remove {m.name}
                        </button>
                      </form>
                    </div>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {ws.invites.length > 0 && (
        <section aria-labelledby="pending" className="mt-3.5 rounded-2xl border border-care-line/60 bg-care-surface py-4">
          <h2 id="pending" className="px-4 pb-2 font-heading text-lg text-care-ink">Invites waiting</h2>
          <ul className="flex flex-col">
            {ws.invites.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-care-line/50 px-4 py-3 first:border-t-0">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="break-all text-sm text-care-ink">{i.email}</span>
                  <span className="text-xs text-care-ink-faint">
                    {INVITE_KIND_LABEL[i.kind]}
                    {i.supervisorName ? `, supervised by ${i.supervisorName}` : ""}, sent {formatShortDate(i.createdAt)}
                    {i.expired ? ", link expired" : ""}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <form action={resendClinicInvite.bind(null, ws.id)}>
                    <input type="hidden" name="inviteId" value={i.id} />
                    <button type="submit" className={TEXT_BUTTON}>Resend</button>
                  </form>
                  <form action={revokeClinicInvite.bind(null, ws.id)}>
                    <input type="hidden" name="inviteId" value={i.id} />
                    <button type="submit" className={TEXT_BUTTON}>Withdraw</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </CareShell>
  );
}
