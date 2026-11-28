"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { IconArrowLeft, IconArrowRight, IconCircleCheck } from "@tabler/icons-react";

import { useSubmitGuard } from "@/hooks/use-submit-guard";
import { setLessonComplete } from "@/lib/courses/actions";

/**
 * The footer of a lesson: back to the previous lesson, and either "Mark
 * complete and continue" or, once done, a way to move on (or undo).
 */
export function LessonCompleteBar({
  lessonId,
  initialComplete,
  prev,
  nextHref,
}: {
  lessonId: string;
  initialComplete: boolean;
  prev: { href: string; title: string } | null;
  /** The next lesson, or the course page when this is the last one. */
  nextHref: string;
}) {
  const router = useRouter();
  const [complete, setComplete] = useState(initialComplete);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { guard, reset } = useSubmitGuard();

  const save = guard((next: boolean, thenGo: boolean) => {
    setError(null);
    startTransition(async () => {
      const result = await setLessonComplete(lessonId, next);
      reset();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setComplete(next);
      if (thenGo) router.push(nextHref);
      else router.refresh();
    });
  });

  return (
    <div className="mt-10 flex flex-col gap-3 border-t border-border pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {prev ? (
          <Link href={prev.href} className="inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-charcoal">
            <IconArrowLeft size={15} stroke={2} aria-hidden />
            {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {complete ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success-text">
              <IconCircleCheck size={17} stroke={2} aria-hidden />
              Completed
            </span>
            <button
              type="button"
              onClick={() => save(false, false)}
              disabled={isPending}
              className="text-sm text-ink-soft underline underline-offset-2 hover:text-charcoal disabled:opacity-50"
            >
              Mark incomplete
            </button>
            <Link
              href={nextHref}
              className="inline-flex items-center gap-2 rounded-full bg-terracotta-fill px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rust-dark"
            >
              Continue
              <IconArrowRight size={15} stroke={2} aria-hidden />
            </Link>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => save(true, true)}
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-full bg-terracotta-fill px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rust-dark disabled:opacity-50"
          >
            <IconCircleCheck size={16} stroke={2} aria-hidden />
            {isPending ? "Saving..." : "Mark complete and continue"}
          </button>
        )}
      </div>
      {error && <p className="text-sm text-error-text">{error}</p>}
    </div>
  );
}
