import { getSession } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/audit/log";
import { getPayoutSheetRows } from "@/lib/payouts/queries";
import { payoutSheetCsv } from "@/lib/payouts/sheet-csv";

/**
 * The manual payout sheet: everyone a payout run would pay right now, with
 * full bank details, as CSV for sending transfers by hand while automatic
 * transfers are blocked. Admin only (checked here as well as by the /admin
 * route guard), never cached, and every download is audit-logged because
 * the file holds account numbers.
 */
export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "admin") return new Response("Not found", { status: 404 });

  const rows = await getPayoutSheetRows();
  await logAuditEvent({
    actor: session,
    action: "payout.export",
    entityType: "payout",
    metadata: { payees: rows.length, totalNaira: rows.reduce((sum, r) => sum + r.amountNaira, 0) },
  });

  const date = new Date().toISOString().slice(0, 10);
  return new Response(payoutSheetCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="hayven-payouts-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
