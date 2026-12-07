"use client";

import { useState, useTransition } from "react";
import { IconFileText, IconCheck } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusBadge, type statusBadgeVariants } from "@/components/ui/status-badge";
import type { VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { formatDate, initialsFromName } from "@/data/format";
import { useSubmitGuard } from "@/hooks/use-submit-guard";
import {
  reviewVerificationRequestReal,
  type VerificationChecks,
  type VerificationDecision,
} from "@/lib/admin/actions";
import type { RealVerificationRequest } from "@/lib/admin/queries";

type Tone = NonNullable<VariantProps<typeof statusBadgeVariants>["tone"]>;

const STATUS_LABEL: Record<string, { label: string; tone: Tone }> = {
  submitted: { label: "Pending review", tone: "amber" },
  in_review: { label: "In review", tone: "amber" },
  approved: { label: "Approved", tone: "sage" },
  rejected: { label: "Rejected", tone: "error" },
  needs_more_info: { label: "Flagged: needs more info", tone: "amber" },
};

export function VerificationDetailPanel({ request }: { request: RealVerificationRequest }) {
  const [isPending, startTransition] = useTransition();
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const status = STATUS_LABEL[request.status] ?? STATUS_LABEL.submitted;
  const isResolved = request.status === "approved" || request.status === "rejected";
  const { guard, reset } = useSubmitGuard();

  // Ticks belong to one request: switching to another request starts unticked,
  // so a check confirmed for one therapist can never carry over to the next.
  const [ticked, setTicked] = useState<{ requestId: string; checks: VerificationChecks }>({
    requestId: request.id,
    checks: NO_CHECKS,
  });
  const checks = ticked.requestId === request.id ? ticked.checks : NO_CHECKS;
  const toggle = (key: keyof VerificationChecks) =>
    setTicked({ requestId: request.id, checks: { ...checks, [key]: !checks[key] } });
  const canApprove = checks.certificateMatches && checks.membershipConfirmed;
  const hasInsurance = request.credentials.some(
    (c) => c.documentType === "insurance" && !!c.expiresOn && c.expiresOn > new Date().toISOString().slice(0, 10)
  );

  const act = guard((action: VerificationDecision) => {
    setPendingAction(action);
    setError(null);
    startTransition(async () => {
      const result = await reviewVerificationRequestReal(request.id, action, checks);
      if (!result.ok) {
        setError(result.error);
        reset();
      }
    });
  });

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-offwhite">
      <div className="flex items-start justify-between p-6 md:p-8">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-full bg-paper text-sm font-medium text-charcoal">
            {initialsFromName(request.therapist.displayName)}
          </span>
          <div>
            <h2 className="font-heading text-lg text-charcoal">{request.therapist.displayName}</h2>
            <p className="text-sm text-muted-foreground">
              {request.therapist.specialties.join(", ") || "No specialty on file"}
            </p>
          </div>
        </div>
        <StatusBadge tone={status.tone} className="shrink-0 px-3 py-1 text-xs">
          {status.label}
        </StatusBadge>
      </div>

      <div className="grid gap-6 px-6 pb-6 md:grid-cols-2 md:px-8">
        <Card lift className="p-5">
          <h3 className="label-micro text-muted-foreground">Application details</h3>
          <div className="mt-3 flex flex-col gap-2.5 text-sm">
            <DetailRow label="Full name" value={request.therapist.displayName} />
            <DetailRow label="Email" value={request.therapist.email} />
            <DetailRow label="Specialty" value={request.therapist.specialties.join(", ") || "Not provided"} />
            <DetailRow label="Professional body" value={request.therapist.professionalBody ?? "Not provided"} />
            <DetailRow label="Membership number" value={request.therapist.membershipNumber ?? "Not provided"} />
            <DetailRow
              label="Years practicing"
              value={request.therapist.yearsPracticing != null ? String(request.therapist.yearsPracticing) : "Not provided"}
            />
          </div>
        </Card>

        <Card lift className="p-5">
          <h3 className="label-micro text-muted-foreground">Submitted documents</h3>
          <div className="mt-3 flex flex-col gap-2">
            {request.credentials.length === 0 && (
              <p className="text-sm text-muted-foreground">No documents uploaded.</p>
            )}
            {request.credentials.map((cred) => (
              <div key={cred.id} className="flex items-center gap-3 rounded-sm bg-offwhite/60 p-3">
                <IconFileText size={18} stroke={1.5} className="shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-charcoal">{cred.fileName}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {cred.documentType === "insurance" ? "Insurance: " : ""}
                    {cred.issuingBody} · uploaded {formatDate(cred.uploadedAt)}
                    {cred.expiresOn && (
                      <span className={cred.expiresOn <= new Date().toISOString().slice(0, 10) ? "font-semibold text-error-text" : ""}>
                        {" "}· cover ends {formatDate(cred.expiresOn)}
                      </span>
                    )}
                  </p>
                </div>
                {cred.signedUrl ? (
                  <a
                    href={cred.signedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 text-xs font-medium text-terracotta hover:underline"
                  >
                    View full document
                  </a>
                ) : (
                  <span className="shrink-0 text-xs text-muted-foreground">Unavailable</span>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="px-6 pb-6 md:px-8">
        <Card lift className="p-5">
          <h3 className="label-micro text-muted-foreground">Verification checklist</h3>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Tick only what you have checked yourself. Approval needs the first two.
          </p>
          <div className="mt-3 flex flex-col gap-3">
            <CheckboxRow
              checked={checks.certificateMatches}
              onChange={() => toggle("certificateMatches")}
              disabled={isResolved}
              label="Certificate matches the claimed credential"
              required
            />
            <CheckboxRow
              checked={checks.membershipConfirmed}
              onChange={() => toggle("membershipConfirmed")}
              disabled={isResolved}
              label="Membership number confirmed with the professional body"
              required
            />
            <CheckboxRow
              checked={checks.goodStanding}
              onChange={() => toggle("goodStanding")}
              disabled={isResolved}
              label='Membership status confirmed "in good standing" (optional, recorded but not shown to parents)'
            />
            <ChecklistRow
              checked={hasInsurance}
              label="Current professional indemnity insurance uploaded (automatic; check the certificate matches)"
            />
          </div>
        </Card>
      </div>

      {error && <p className="px-6 text-sm text-error-text md:px-8">{error}</p>}

      <div className="mt-auto flex flex-wrap gap-3 border-t border-charcoal/10 px-6 py-5 md:px-8">
        {!isResolved && !canApprove && (
          <p className="w-full text-xs text-muted-foreground">
            Tick the certificate and membership checks to approve.
          </p>
        )}
        <Button
          onClick={() => act("approved")}
          disabled={isPending || isResolved || !canApprove}
          className="flex-1 min-w-40"
        >
          {isPending && pendingAction === "approved"
            ? "Approving..."
            : "Approve & issue verified badge"}
        </Button>
        <Button
          variant="outline"
          onClick={() => act("needs_more_info")}
          disabled={isPending || isResolved}
          className="flex-1 min-w-36"
        >
          Request more info
        </Button>
        <Button
          variant="outline"
          onClick={() => act("rejected")}
          disabled={isPending || isResolved}
          className="flex-1 min-w-28 border-error text-error-text hover:bg-error/5"
        >
          Reject
        </Button>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium text-charcoal">{value}</span>
    </div>
  );
}

const NO_CHECKS: VerificationChecks = { certificateMatches: false, membershipConfirmed: false, goodStanding: false };

function CheckboxRow({
  checked,
  onChange,
  disabled,
  label,
  required,
}: {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  label: string;
  required?: boolean;
}) {
  return (
    <label className={cn("flex items-start gap-2.5", disabled ? "cursor-default opacity-70" : "cursor-pointer")}>
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className="mt-0.5 size-4 shrink-0 accent-terracotta-fill"
      />
      <span className="text-sm text-charcoal">
        {label}
        {required && <span className="text-muted-foreground"> (required)</span>}
      </span>
    </label>
  );
}

/** A row the admin can't tick: it reflects what's on file. */
function ChecklistRow({ checked, label }: { checked: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className={cn(
          "flex size-4 shrink-0 items-center justify-center rounded-[3px]",
          checked ? "bg-terracotta-fill text-white" : "border border-border"
        )}
      >
        {checked && <IconCheck size={11} stroke={3} />}
      </span>
      <span className="text-sm text-charcoal">{label}</span>
    </div>
  );
}
