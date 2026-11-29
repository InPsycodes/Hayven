"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatNaira } from "@/data/format";
import { useSubmitGuard } from "@/hooks/use-submit-guard";
import { recordManualPayout } from "@/lib/payouts/actions";

/**
 * "Record manual payout" on a row of the payout page: for money already sent
 * by hand. Asks for the transfer reference and an explicit confirmation of
 * the exact amount, which the server re-checks against the ledger.
 */
export function ManualPayoutForm({ therapistId, name, amountNaira }: { therapistId: string; name: string; amountNaira: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reference, setReference] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const { guard, reset } = useSubmitGuard();

  if (!open) {
    return (
      <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(true)}>
        Record manual payout
      </Button>
    );
  }

  return (
    <form
      className="flex w-full flex-col gap-3 rounded-sm bg-offwhite/70 p-3 ring-1 ring-border"
      onSubmit={guard((e: React.FormEvent) => {
        e.preventDefault();
        setMessage(null);
        startTransition(async () => {
          const r = await recordManualPayout(therapistId, amountNaira, reference);
          reset();
          if (r.ok) {
            setMessage({ ok: true, text: `Recorded: ${formatNaira(r.amount)} to ${name}, ${r.count} item${r.count === 1 ? "" : "s"}. They've been notified.` });
            router.refresh();
          } else setMessage({ ok: false, text: r.error });
        });
      })}
    >
      <p className="text-xs text-muted-foreground">
        Only after the money has left the account. This marks {name}&apos;s cleared earnings as paid, so no payout run
        will pay them again.
      </p>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`ref-${therapistId}`}>Transfer reference</Label>
        <Input
          id={`ref-${therapistId}`}
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          placeholder="From the Flutterwave dashboard or your bank"
          required
          minLength={3}
          maxLength={100}
        />
      </div>
      <label className="flex items-start gap-2 text-sm text-charcoal">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
          className="mt-1 size-4 accent-terracotta"
        />
        I sent exactly {formatNaira(amountNaira)} to {name}&apos;s account on the payout sheet.
      </label>
      {message && <p className={`text-xs ${message.ok ? "text-success-text" : "text-error-text"}`}>{message.text}</p>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="accent" disabled={isPending || !confirmed || reference.trim().length < 3}>
          {isPending ? "Recording..." : "Record as paid"}
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={isPending} onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
