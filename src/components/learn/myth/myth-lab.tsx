"use client";

import Link from "next/link";
import { useState } from "react";

import { renderInline } from "@/components/learn/inline";
import { trackEvent } from "@/lib/analytics/client";
import { ANALYTICS_EVENTS } from "@/lib/analytics/events";
import { cn } from "@/lib/utils";

export interface LabQuestion {
  slug: string;
  edition: number | null;
  question: string;
  options: { text: string; correct: boolean }[];
  why?: string;
}

/**
 * The Myth Lab on the series page: one "Myth or Fact?" question from each
 * published edition, in turn. Same questions as the editions themselves, so
 * there's nothing extra to review. Nothing is stored; the only trace is the
 * coarse quiz event (edition, right/wrong, source "lab").
 */
export function MythLab({ questions }: { questions: LabQuestion[] }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  if (questions.length === 0) return null;

  const q = questions[index % questions.length];
  const answered = picked !== null;
  const right = answered && q.options[picked].correct;
  const correctText = q.options.find((o) => o.correct)?.text;

  const pick = (i: number) => {
    if (answered) return;
    setPicked(i);
    trackEvent(ANALYTICS_EVENTS.mythQuizAnswered, {
      result: q.options[i].correct ? "right" : "wrong",
      source: "lab",
      ...(q.edition ? { edition: q.edition } : {}),
    });
  };

  const next = () => {
    setIndex((i) => i + 1);
    setPicked(null);
  };

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <p className="font-serif text-[1.4rem] leading-snug font-medium text-care-ink md:text-[1.75rem]">
        &ldquo;{renderInline(q.question)}&rdquo;
      </p>
      <div className="flex flex-wrap gap-2.5">
        {q.options.map((option, i) => {
          const showCorrect = answered && option.correct;
          const showWrong = answered && picked === i && !option.correct;
          return (
            <button
              key={`${index}-${i}`}
              type="button"
              onClick={() => pick(i)}
              aria-pressed={picked === i}
              disabled={answered && picked !== i && !option.correct}
              className={cn(
                "min-h-12 rounded-xl border-2 px-5 font-semibold transition-colors active:scale-[0.97]",
                showCorrect && "border-care-sage-bright bg-care-sage-bright text-care-bg",
                showWrong && "border-[#e0705a] text-care-ink",
                !answered && "border-care-line text-care-ink hover:border-care-ink-soft",
                answered && !showCorrect && !showWrong && "border-care-line text-care-ink-faint"
              )}
            >
              {option.text}
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        {answered && (
          <div className="flex flex-col gap-2 rounded-2xl bg-care-raised p-5">
            <span
              className={cn(
                "font-[family-name:var(--font-myth)] text-lg font-extrabold",
                right ? "text-care-sage-bright" : "text-[#e0705a]"
              )}
            >
              {right ? "You got it." : `Not quite. The evidence says: ${correctText}`}
            </span>
            {q.why && <span className="leading-relaxed text-care-ink-soft">{renderInline(q.why)}</span>}
            <span className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
              <Link href={`/learn/${q.slug}`} className="font-semibold text-care-accent hover:text-care-ink">
                Read the edition →
              </Link>
              {questions.length > 1 && (
                <button
                  type="button"
                  onClick={next}
                  className="min-h-11 rounded-xl border border-care-line px-4 font-semibold text-care-ink hover:border-care-ink-soft"
                >
                  Next question
                </button>
              )}
            </span>
          </div>
        )}
      </div>
      <span className="font-[family-name:var(--font-myth-hand)] text-2xl text-care-amber">
        Question {(index % questions.length) + 1} of {questions.length}
      </span>
    </div>
  );
}
