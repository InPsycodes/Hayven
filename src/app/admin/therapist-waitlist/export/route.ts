import { getSession } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit/log";
import { csvCell } from "@/lib/payouts/sheet-csv";
import { getTherapistWaitlist } from "@/lib/therapist-waitlist/queries";
import {
  formatPhone,
  labelFor,
  PROFESSIONS,
  SESSION_MODES,
  WAITLIST_BODIES,
  WAITLIST_STATUSES,
  YEARS,
} from "@/lib/therapist-waitlist/options";

/**
 * The therapist waiting list as CSV. Admin only (checked here as well as by
 * the /admin route guard), never cached, and audit-logged because it holds
 * names, emails and phone numbers.
 */
export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "admin") return new Response("Not found", { status: 404 });

  const rows = await getTherapistWaitlist();
  await logAuditEvent({
    actor: session,
    action: "therapist_waitlist.export",
    entityType: "therapist_waitlist",
    metadata: { rows: rows.length },
  });

  const header = [
    "Name",
    "Email",
    "WhatsApp",
    "Practice",
    "Professional body",
    "State",
    "Years in practice",
    "Sees families",
    "Heard about Hayven",
    "Status",
    "Notes",
    "Joined",
    "Invited",
  ];
  const lines = [header.map(csvCell).join(",")];
  for (const r of rows) {
    lines.push(
      [
        r.fullName,
        r.email,
        formatPhone(r.phone),
        labelFor(PROFESSIONS, r.profession),
        WAITLIST_BODIES.find((b) => b.value === r.professionalBody)?.short ?? r.professionalBody,
        r.state,
        labelFor(YEARS, r.yearsInPractice),
        labelFor(SESSION_MODES, r.sessionMode),
        r.referredBy ?? "",
        r.applied ? "Applied" : labelFor(WAITLIST_STATUSES, r.status),
        r.notes ?? "",
        r.createdAt.slice(0, 10),
        r.invitedAt?.slice(0, 10) ?? "",
      ]
        .map(csvCell)
        .join(",")
    );
  }

  const date = new Date().toISOString().slice(0, 10);
  return new Response(lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="hayven-therapist-waitlist-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
