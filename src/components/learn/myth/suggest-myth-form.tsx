"use client";

import { useState, useTransition } from "react";

import { useSubmitGuard } from "@/hooks/use-submit-guard";
import { submitMythSuggestion } from "@/lib/learning/myth-actions";

/** "What have you always heard about children?" Anonymous suggestion box. */
export function SuggestMythForm() {
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { guard, reset } = useSubmitGuard();

  if (sent) {
    return (
      <p role="status" className="rounded-2xl bg-white/15 p-5 text-base leading-relaxed">
        Thank you. The team reads every suggestion, and yours might become a future edition.
      </p>
    );
  }

  return (
    <form
      className="flex flex-col gap-2.5"
      onSubmit={guard((e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        startTransition(async () => {
          const result = await submitMythSuggestion(text);
          reset();
          if (result.ok) setSent(true);
          else setError(result.error);
        });
      })}
    >
      <label htmlFor="myth-suggestion" className="text-sm font-semibold">
        The belief
      </label>
      <textarea
        id="myth-suggestion"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        maxLength={500}
        required
        placeholder="e.g. If you carry a baby too much, they will get used to it"
        className="resize-y rounded-2xl bg-[#fff8f1] px-4 py-3 text-[0.95rem] text-care-bg outline-none placeholder:text-[#6b5d4c] focus-visible:ring-2 focus-visible:ring-care-bg"
      />
      <span className="text-xs text-white/90">
        Please don&apos;t include your child&apos;s name or anything that identifies them. Suggestions are anonymous.
      </span>
      {error && (
        <span role="alert" className="text-sm font-semibold">
          {error}
        </span>
      )}
      <button
        type="submit"
        disabled={isPending}
        className="mt-1 min-h-11 w-fit rounded-full bg-care-bg px-6 text-sm font-bold text-care-ink disabled:opacity-60"
      >
        {isPending ? "Sending..." : "Send it to the team"}
      </button>
    </form>
  );
}
