"use client";

import { useId, useState } from "react";
import { IconCircleCheck, IconCircleX } from "@tabler/icons-react";

import { cn } from "@/lib/utils";
import { renderInline } from "./inline";

/**
 * A "check your understanding" question inside a lesson. Purely for the
 * learner: nothing is recorded, and it never blocks marking the lesson done.
 */
export function KnowledgeCheck({
  question,
  options,
  why,
}: {
  question: string;
  options: { text: string; correct: boolean }[];
  why?: string;
}) {
  const name = useId();
  const [picked, setPicked] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const right = picked !== null && options[picked].correct;

  return (
    <fieldset className="rounded-2xl border border-terracotta/30 bg-ivory/40 p-5">
      <legend className="px-1.5 text-xs font-semibold tracking-[0.08em] text-rust-dark uppercase">
        Check your understanding
      </legend>
      <p className="font-medium text-charcoal">{renderInline(question)}</p>
      <div className="mt-3 flex flex-col gap-2">
        {options.map((option, i) => (
          <label
            key={i}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-xl bg-canvas-white px-3.5 py-3 text-sm ring-1 ring-border transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-terracotta",
              checked && option.correct && "ring-2 ring-success",
              checked && picked === i && !option.correct && "ring-2 ring-error-text"
            )}
          >
            <input
              type="radio"
              name={name}
              checked={picked === i}
              onChange={() => {
                setPicked(i);
                setChecked(false);
              }}
              className="accent-terracotta"
            />
            <span className="text-charcoal">{renderInline(option.text)}</span>
          </label>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={picked === null}
          onClick={() => setChecked(true)}
          className="rounded-full bg-charcoal px-4 py-2 text-sm font-semibold text-canvas-white transition-opacity disabled:opacity-40"
        >
          Check answer
        </button>
        <p aria-live="polite" className="text-sm">
          {checked &&
            (right ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-success-text">
                <IconCircleCheck size={16} stroke={2} aria-hidden />
                That&apos;s right.
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-medium text-error-text">
                <IconCircleX size={16} stroke={2} aria-hidden />
                Not quite. Have another look.
              </span>
            ))}
        </p>
      </div>
      {checked && right && why && <p className="mt-3 text-sm leading-relaxed text-ink-soft">{renderInline(why)}</p>}
    </fieldset>
  );
}
