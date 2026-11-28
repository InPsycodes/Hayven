"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { setMythSuggestionStatus } from "@/lib/learning/myth-actions";
import type { MythSuggestion } from "@/lib/learning/myth-queries";

const TONE = { new: "amber", shortlisted: "rust", used: "sage", dismissed: "grey" } as const;
const NEXT: { status: MythSuggestion["status"]; label: string }[] = [
  { status: "shortlisted", label: "Shortlist" },
  { status: "used", label: "Used" },
  { status: "dismissed", label: "Dismiss" },
];

function Row({ suggestion }: { suggestion: MythSuggestion }) {
  const [status, setStatus] = useState(suggestion.status);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <li className="flex flex-col gap-2 border-b border-charcoal/8 px-3 py-3 last:border-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="min-w-0 flex-1 text-sm text-charcoal">{suggestion.body}</p>
        <StatusBadge tone={TONE[status]}>{status}</StatusBadge>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">
          {new Date(suggestion.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
        </span>
        {NEXT.filter((n) => n.status !== status).map((n) => (
          <Button
            key={n.status}
            size="sm"
            variant="ghost"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                const result = await setMythSuggestionStatus(suggestion.id, n.status);
                if (result.ok) setStatus(n.status);
                else setError(result.error);
              })
            }
          >
            {n.label}
          </Button>
        ))}
      </div>
      {error && <p className="text-xs text-error-text">{error}</p>}
    </li>
  );
}

export function MythSuggestionList({ suggestions }: { suggestions: MythSuggestion[] }) {
  return (
    <div className="rounded-sm bg-white p-4 shadow-[0_1px_2px_rgba(26,26,26,.04),0_6px_16px_-10px_rgba(26,26,26,.15)] md:p-5">
      {suggestions.length === 0 ? (
        <p className="px-3 py-8 text-center text-sm text-muted-foreground">No suggestions yet.</p>
      ) : (
        <ul>
          {suggestions.map((s) => (
            <Row key={s.id} suggestion={s} />
          ))}
        </ul>
      )}
    </div>
  );
}
