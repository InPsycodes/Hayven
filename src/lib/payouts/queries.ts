import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSession } from "@/lib/auth/session";
import { MIN_PAYOUT_NAIRA } from "@/lib/payouts/commission";
import { getBanks } from "@/lib/payments/banks";
import type { PayoutSheetRow } from "@/lib/payouts/sheet-csv";

export interface EarningsSummary {
  /** Net naira earned but not yet past the EARNING_HOLD_MS hold. */
  pending: number;
  /** Net naira past the hold, waiting for the next payout run. */
  available: number;
  /** Net naira held while a session is disputed. */
  held: number;
  /** Net naira already paid out. */
  paid: number;
}

export interface EarningRow {
  id: string;
  source: "session" | "retained_cancellation";
  netAmount: number;
  grossAmount: number;
  commissionAmount: number;
  /** Raw ledger status. */
  status: "pending" | "held" | "paid" | "reversed";
  /** Status for display: "pending" that's past the hold shows as "available". */
  displayStatus: "pending" | "available" | "held" | "paid" | "reversed";
  payableAt: string;
  createdAt: string;
  childFirstName: string | null;
}

const ZERO: EarningsSummary = { pending: 0, available: 0, held: 0, paid: 0 };

export async function getEarningsSummary(therapistProfileId: string): Promise<EarningsSummary> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("therapist_earnings")
    .select("net_amount, status, payable_at")
    .eq("therapist_id", therapistProfileId);
  if (error || !data) return ZERO;

  const now = Date.now();
  const out: EarningsSummary = { ...ZERO };
  for (const e of data) {
    if (e.status === "paid") out.paid += e.net_amount;
    else if (e.status === "held") out.held += e.net_amount;
    else if (e.status === "pending") {
      if (new Date(e.payable_at).getTime() <= now) out.available += e.net_amount;
      else out.pending += e.net_amount;
    }
  }
  return out;
}

export async function getEarningRows(therapistProfileId: string): Promise<EarningRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("therapist_earnings")
    .select("id, source, net_amount, gross_amount, commission_amount, status, payable_at, created_at, bookings(children(first_name))")
    .eq("therapist_id", therapistProfileId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error || !data) return [];

  const now = Date.now();
  return data.map((e) => ({
    id: e.id,
    source: e.source,
    netAmount: e.net_amount,
    grossAmount: e.gross_amount,
    commissionAmount: e.commission_amount,
    status: e.status,
    displayStatus:
      e.status === "pending" && new Date(e.payable_at).getTime() <= now ? "available" : e.status,
    payableAt: e.payable_at,
    createdAt: e.created_at,
    childFirstName:
      (e.bookings as unknown as { children: { first_name: string } | null } | null)?.children?.first_name ?? null,
  }));
}

// --- admin ---------------------------------------------------------------

export interface PayoutPreviewRow {
  therapistId: string;
  name: string;
  clearedNaira: number;
  earningCount: number;
  hasBank: boolean;
  /** Set when the payout goes to the therapist's clinic. */
  clinicName: string | null;
  eligible: boolean;
}

/** Every therapist with cleared, unpaid earnings -- what a payout run would do. */
export async function getPayoutPreview(): Promise<PayoutPreviewRow[]> {
  const admin = createAdminClient();
  const { data: earnings, error } = await admin
    .from("therapist_earnings")
    .select("therapist_id, net_amount")
    .eq("status", "pending")
    .is("payout_id", null)
    .lte("payable_at", new Date().toISOString());
  if (error || !earnings || earnings.length === 0) return [];

  const byTherapist = new Map<string, { total: number; count: number }>();
  for (const e of earnings) {
    const g = byTherapist.get(e.therapist_id) ?? { total: 0, count: 0 };
    g.total += e.net_amount;
    g.count += 1;
    byTherapist.set(e.therapist_id, g);
  }

  const ids = [...byTherapist.keys()];
  // With the therapist's clinic when they have one (payouts then go to the
  // clinic's account); without it if the clinics table isn't there yet.
  type PreviewProfile = {
    id: string;
    bank_account_number: string | null;
    users: unknown;
    clinics?: { name: string; bank_account_number: string | null } | null;
  };
  const withClinic = await admin
    .from("therapist_profiles")
    .select("id, bank_account_number, users(full_name), clinics(name, bank_account_number)")
    .in("id", ids);
  const profiles = (
    withClinic.error
      ? (await admin.from("therapist_profiles").select("id, bank_account_number, users(full_name)").in("id", ids)).data
      : withClinic.data
  ) as unknown as PreviewProfile[] | null;
  const profById = new Map((profiles ?? []).map((p) => [p.id, p]));

  return ids
    .map((id) => {
      const g = byTherapist.get(id)!;
      const p = profById.get(id);
      const clinic = p?.clinics ?? null;
      const hasBank = clinic ? !!clinic.bank_account_number : !!p?.bank_account_number;
      return {
        therapistId: id,
        name: (p?.users as unknown as { full_name: string } | null)?.full_name ?? "Unknown",
        clearedNaira: g.total,
        earningCount: g.count,
        hasBank,
        clinicName: clinic?.name ?? null,
        eligible: hasBank && g.total >= MIN_PAYOUT_NAIRA,
      };
    })
    .sort((a, b) => b.clearedNaira - a.clearedNaira);
}

/**
 * Admin-only: who to pay by hand right now, with full bank details, for the
 * payout sheet download. Exactly the rows a payout run would pay (cleared,
 * unpaid, at or above the minimum, bank on file), paid to the clinic's
 * account where the therapist belongs to one. The caller checks the session.
 */
export async function getPayoutSheetRows(): Promise<PayoutSheetRow[]> {
  const preview = (await getPayoutPreview()).filter((p) => p.eligible);
  if (preview.length === 0) return [];

  const admin = createAdminClient();
  type SheetProfile = {
    id: string;
    bank_code: string | null;
    bank_account_number: string | null;
    bank_account_name: string | null;
    clinics?: { name: string; bank_code: string | null; bank_account_number: string | null; bank_account_name: string | null } | null;
  };
  const ids = preview.map((p) => p.therapistId);
  const base = "id, bank_code, bank_account_number, bank_account_name";
  const withClinic = await admin
    .from("therapist_profiles")
    .select(`${base}, clinics(name, bank_code, bank_account_number, bank_account_name)`)
    .in("id", ids);
  const profiles = (
    withClinic.error ? (await admin.from("therapist_profiles").select(base).in("id", ids)).data : withClinic.data
  ) as unknown as SheetProfile[] | null;
  const profById = new Map((profiles ?? []).map((p) => [p.id, p]));
  const bankNames = new Map((await getBanks()).map((b) => [b.code, b.name]));

  return preview.map((p) => {
    const prof = profById.get(p.therapistId);
    const clinic = prof?.clinics ?? null;
    const account = clinic ?? prof;
    const code = account?.bank_code ?? "";
    return {
      payee: clinic?.name ?? p.name,
      therapist: p.name,
      accountName: account?.bank_account_name ?? "",
      bankName: bankNames.get(code) ?? "",
      bankCode: code,
      accountNumber: account?.bank_account_number ?? "",
      amountNaira: p.clearedNaira,
      items: p.earningCount,
      narration: clinic
        ? `Hayven payout for ${p.name}, ${p.earningCount} item${p.earningCount === 1 ? "" : "s"}`
        : `Hayven payout, ${p.earningCount} item${p.earningCount === 1 ? "" : "s"}`,
    };
  });
}

export interface PayoutHistoryRow {
  id: string;
  therapistName: string;
  amount: number;
  earningCount: number;
  status: "pending" | "processing" | "paid" | "failed";
  failureReason: string | null;
  createdAt: string;
  paidAt: string | null;
  /** Sent by hand and recorded with recordManualPayout (no Flutterwave transfer id). */
  manual: boolean;
}

export async function getPayoutHistory(limit = 50): Promise<PayoutHistoryRow[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("payouts")
    .select("id, amount, earning_count, status, failure_reason, created_at, paid_at, transfer_id, therapist_profiles(users(full_name))")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return data.map((p) => ({
    id: p.id,
    therapistName:
      (p.therapist_profiles as unknown as { users: { full_name: string } | null } | null)?.users?.full_name ??
      "Unknown",
    amount: p.amount,
    earningCount: p.earning_count,
    status: p.status,
    failureReason: p.failure_reason,
    createdAt: p.created_at,
    paidAt: p.paid_at,
    manual: p.status === "paid" && !p.transfer_id,
  }));
}

export interface BankDetails {
  bankCode: string;
  accountNumberMasked: string;
  accountName: string;
}

/**
 * The therapist's saved payout bank account. Resilient to a pre-0074 DB.
 *
 * bank_account_number/bank_code/bank_account_name are select-revoked from
 * `authenticated` and `anon` entirely (0084) -- they were previously
 * reachable by anyone via the regular client, since RLS is row-level and
 * can't restrict columns. Same pattern as getConfidentialNote: read via the
 * service-role client, then independently re-verify the caller actually
 * owns this profile before returning anything.
 */
export async function getBankDetails(therapistProfileId: string): Promise<BankDetails | null> {
  const session = await getSession();
  if (!session || session.role !== "therapist") return null;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("therapist_profiles")
    .select("user_id, bank_code, bank_account_number, bank_account_name")
    .eq("id", therapistProfileId)
    .maybeSingle();
  if (error || !data || data.user_id !== session.userId || !data.bank_account_number) return null;

  const num = String(data.bank_account_number);
  return {
    bankCode: data.bank_code ?? "",
    accountNumberMasked: num.length > 4 ? `••••${num.slice(-4)}` : num,
    accountName: data.bank_account_name ?? "",
  };
}
