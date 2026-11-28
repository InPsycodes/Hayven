"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics/client";
import { ANALYTICS_EVENTS } from "@/lib/analytics/events";
import { renderInline } from "@/components/learn/inline";

/**
 * "Myth or Fact?" before a Myth Debugged edition: the reader guesses, then
 * sees the evidence-based answer. Nothing is stored; a coarse analytics
 * event (edition + right/wrong) is the only trace.
 */
export function MythOrFact({
  claim,
  options,
  why,
  edition,
}: {
  claim: string;
  options: { text: string; correct: boolean }[];
  why?: string;
  edition: number | null;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const answered = picked !== null;
  const right = answered && options[picked].correct;
  const correctText = options.find((o) => o.correct)?.text;

  const pick = (i: number) => {
    if (answered) return;
    setPicked(i);
    trackEvent(ANALYTICS_EVENTS.mythQuizAnswered, {
      result: options[i].correct ? "right" : "wrong",
      ...(edition ? { edition } : {}),
    });
  };

  return (
    <section
      aria-labelledby="myth-or-fact"
      className="flex flex-col gap-4 rounded-3xl border-2 border-care-amber bg-care-raised p-6 md:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="myth-or-fact" className="font-[family-name:var(--font-myth)] text-2xl font-extrabold text-care-amber">
          MYTH OR FACT?
        </h2>
        <span className="text-sm text-care-ink-faint">Guess before you read</span>
      </div>
      <p className="text-lg leading-snug font-medium text-care-ink md:text-xl">{renderInline(claim)}</p>
      <div className="flex flex-wrap gap-2.5">
        {options.map((option, i) => (
          <button
            key={i}
            type="button"
            onClick={() => pick(i)}
            aria-pressed={picked === i}
            disabled={answered && picked !== i}
            className={cn(
              "min-h-11 rounded-full border-2 px-5 py-2 text-[0.95rem] font-semibold transition-colors",
              picked === i
                ? "border-care-ink bg-care-ink text-care-bg"
                : "border-care-line text-care-ink hover:border-care-ink-soft disabled:opacity-50"
            )}
          >
            {option.text}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {answered && (
          <div className="flex flex-col gap-1.5 rounded-2xl bg-care-bg p-4">
            <span
              className={cn(
                "font-[family-name:var(--font-myth)] text-lg font-extrabold",
                right ? "text-care-sage-bright" : "text-care-amber"
              )}
            >
              {right ? "You got it." : `The evidence says: ${correctText}`}
            </span>
            {why && <span className="text-[0.95rem] leading-relaxed text-care-ink-soft">{renderInline(why)}</span>}
          </div>
        )}
      </div>
    </section>
  );
}
