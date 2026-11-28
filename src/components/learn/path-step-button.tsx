"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { IconArrowRight, IconCircleCheck } from "@tabler/icons-react";

import { useSubmitGuard } from "@/hooks/use-submit-guard";
import { setPathStepComplete } from "@/lib/learning/path-actions";

/**
 * "Mark as done and continue" at the foot of an article opened from a
 * Learning Path. Only rendered for signed-in readers; everyone else gets a
 * plain link to the next step.
 */
export function PathStepButton({
  stepId,
  initialDone,
  nextHref,
  nextLabel,
}: {
  stepId: string;
  initialDone: boolean;
  nextHref: string;
  nextLabel: string;
}) {
  const router = useRouter();
  const [done, setDone] = useState(initialDone);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { guard, reset } = useSubmitGuard();

  const save = guard((complete: boolean, go: boolean) => {
    setError(null);
    startTransition(async () => {
      const result = await setPathStepComplete(stepId, complete);
      reset();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDone(complete);
      if (go) router.push(nextHref);
    });
  });

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      {done ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-care-sage-bright">
            <IconCircleCheck size={17} stroke={2} aria-hidden />
            Done
          </span>
          <button
            type="button"
            onClick={() => save(false, false)}
            disabled={isPending}
            className="text-sm text-care-ink-soft underline underline-offset-2 hover:text-care-ink disabled:opacity-50"
          >
            Undo
          </button>
          <Link
            href={nextHref}
            className="inline-flex items-center gap-2 rounded-full bg-care-accent-deep px-5 py-2.5 text-sm font-semibold text-white"
          >
            {nextLabel}
            <IconArrowRight size={15} stroke={2} aria-hidden />
          </Link>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => save(true, true)}
          disabled={isPending}
          className="inline-flex items-center gap-2 rounded-full bg-care-accent-deep px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          <IconCircleCheck size={16} stroke={2} aria-hidden />
          {isPending ? "Saving..." : "Mark as done and continue"}
        </button>
      )}
      {error && <p className="text-sm text-error-text">{error}</p>}
    </div>
  );
}
