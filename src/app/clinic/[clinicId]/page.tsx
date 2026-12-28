import Link from "next/link";
import { IconLock } from "@tabler/icons-react";

import { CareShell } from "@/components/care/care-shell";
import { requireClinicOwner } from "@/lib/clinic-workspace/access";
import { getClinicWorkspace } from "@/lib/clinic-workspace/queries";
import { formatRate } from "@/lib/payouts/commission";
import { formatDate } from "@/data/format";

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-2xl border border-care-line/60 bg-care-surface p-4">
      <span className="text-xs text-care-ink-soft">{label}</span>
      <span className="font-heading text-[30px] leading-none text-care-ink">{value}</span>
      <span className="text-xs text-care-ink-faint">{sub}</span>
    </div>
  );
}

export default async function ClinicOverviewPage({ params }: { params: Promise<{ clinicId: string }> }) {
  const { clinicId } = await params;
  await requireClinicOwner(clinicId);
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

  const therapists = ws.members.filter((m) => m.isTherapist);
  const unsupervised = therapists.filter((m) => !m.isSupervisor && m.therapistProfileId && !m.supervisorUserId);
  const staleInvites = ws.invites.filter((i) => i.stale);
  const notFinished = therapists.filter((m) => !m.therapistProfileId);
  const attention = [
    ...unsupervised.map((m) => ({
      key: `sup-${m.memberId}`,
      title: `${m.name} has no supervisor`,
      body: "Their reports reach families without a second check.",
      action: "Choose a supervisor",
    })),
    ...(staleInvites.length > 0
      ? [
          {
            key: "invites",
            title: `${staleInvites.length} invite${staleInvites.length === 1 ? "" : "s"} not accepted`,
            body: staleInvites.map((i) => i.email).join(", "),
            action: "Resend",
          },
        ]
      : []),
    ...notFinished.map((m) => ({
      key: `profile-${m.memberId}`,
      title: `${m.name} hasn't finished signing up`,
      body: "They need to complete their therapist profile before Hayven can verify them.",
      action: "See staff",
    })),
  ];

  return (
    <CareShell>
      <header className="flex flex-wrap items-end justify-between gap-4 py-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="font-heading text-2xl text-care-ink lg:text-[28px]">{ws.name}</h1>
          <p className="text-[13px] text-care-ink-faint">
            {therapists.length} therapist{therapists.length === 1 ? "" : "s"}, {ws.childrenInCare}{" "}
            {ws.childrenInCare === 1 ? "child" : "children"} in the clinic&apos;s care
          </p>
        </div>
        <Link
          href={`/clinic/${ws.id}/staff`}
          className="inline-flex min-h-11 items-center rounded-lg bg-care-accent-deep px-4 text-[13px] font-semibold text-white hover:bg-care-accent-deep/85"
        >
          Invite staff
        </Link>
      </header>

      <section aria-label="At a glance" className="mt-4 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Stat
          label="Therapists"
          value={String(therapists.length)}
          sub={ws.invites.length > 0 ? `${ws.invites.length} invite${ws.invites.length === 1 ? "" : "s"} waiting` : "No invites waiting"}
        />
        <Stat label="Children in care" value={String(ws.childrenInCare)} sub="With the clinic's therapists" />
        <Stat label="Sessions, last 7 days" value={String(ws.sessionsLast7Days)} sub="Recorded on Hayven" />
        <Stat label="Session records unfinished" value={String(ws.draftsOverdue)} sub="Still drafts 2 days after" />
      </section>

      <div className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        <section aria-labelledby="caseloads" className="min-w-0 rounded-2xl border border-care-line/60 bg-care-surface py-4 lg:col-span-8">
          <div className="flex items-baseline justify-between px-4 pb-3">
            <h2 id="caseloads" className="font-heading text-lg text-care-ink">Caseloads</h2>
            <Link href={`/clinic/${ws.id}/staff`} className="text-xs text-care-accent-bright hover:text-care-ink">
              All staff
            </Link>
          </div>
          {therapists.length === 0 ? (
            <p className="px-4 text-sm text-care-ink-soft">No therapists yet. Invite your team from the Staff page.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-[13px]">
                <thead className="text-[11px] text-care-ink-faint">
                  <tr>
                    <th scope="col" className="px-4 py-2 font-medium">Therapist</th>
                    <th scope="col" className="px-4 py-2 font-medium">Supervisor</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">Children</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">Sessions (7 days)</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">Unfinished</th>
                  </tr>
                </thead>
                <tbody>
                  {therapists.map((m) => (
                    <tr key={m.memberId} className="border-t border-care-line/50">
                      <th scope="row" className="px-4 py-2.5 font-medium text-care-ink">
                        <span className="flex flex-col">
                          {m.name}
                          {m.discipline && <span className="text-[11px] font-normal text-care-ink-faint">{m.discipline}</span>}
                        </span>
                      </th>
                      <td className={m.supervisorName || m.isSupervisor ? "px-4 py-2.5 text-care-ink-soft" : "px-4 py-2.5 text-care-amber"}>
                        {m.supervisorName ?? (m.isSupervisor ? "Supervises others" : "None yet")}
                      </td>
                      <td className="px-4 py-2.5 text-right text-care-ink">{m.children}</td>
                      <td className="px-4 py-2.5 text-right text-care-ink">{m.sessionsLast7Days}</td>
                      <td className={m.draftsOverdue > 0 ? "px-4 py-2.5 text-right text-care-amber" : "px-4 py-2.5 text-right text-care-ink"}>
                        {m.draftsOverdue}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="flex min-w-0 flex-col gap-3.5 lg:col-span-4">
          <section aria-labelledby="attention" className="rounded-2xl border border-care-line/60 bg-care-surface p-4">
            <h2 id="attention" className="font-heading text-lg text-care-ink">Needs you</h2>
            {attention.length === 0 ? (
              <p className="mt-2 text-sm text-care-ink-soft">Nothing right now.</p>
            ) : (
              <ul className="mt-2 flex flex-col divide-y divide-care-line/50">
                {attention.slice(0, 5).map((a) => (
                  <li key={a.key} className="flex flex-col gap-1 py-2.5 text-sm">
                    <span className="text-care-ink">{a.title}</span>
                    <span className="break-words text-xs text-care-ink-soft">{a.body}</span>
                    <Link href={`/clinic/${ws.id}/staff`} className="w-fit text-xs text-care-accent-bright hover:text-care-ink">
                      {a.action}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="privacy" className="flex gap-3 rounded-2xl border border-care-line p-4">
            <IconLock size={18} stroke={1.7} aria-hidden className="mt-0.5 shrink-0 text-care-sage-bright" />
            <div className="flex flex-col gap-1">
              <h2 id="privacy" className="text-sm font-semibold text-care-ink">What you can see</h2>
              <p className="text-xs leading-relaxed text-care-ink-soft">
                Who works here, how busy they are and whether session records are finished. Children&apos;s records,
                session notes and reports stay with their therapists and supervisors.
              </p>
            </div>
          </section>

          <section aria-labelledby="terms" className="rounded-2xl border border-care-line/60 bg-care-surface p-4">
            <h2 id="terms" className="text-sm font-semibold text-care-ink">Your terms with Hayven</h2>
            <p className="mt-1 text-xs leading-relaxed text-care-ink-soft">
              {ws.inPilot
                ? `Pilot until ${formatDate(ws.pilotEndsOn!)}: Hayven takes ${formatRate(ws.pilotRate)} of sessions booked through Hayven, then ${formatRate(ws.commissionRate)}.`
                : `Hayven takes ${formatRate(ws.commissionRate)} of sessions booked through Hayven.`}
            </p>
          </section>
        </div>
      </div>
    </CareShell>
  );
}
