"use client";

import Link from "next/link";
import { useState } from "react";

import { VERDICT_STYLE, VerdictStamp } from "@/components/learn/myth/verdict-stamp";
import { VERDICTS, type Verdict } from "@/lib/learning/taxonomy";
import { cn } from "@/lib/utils";

/**
 * The five verdicts as tiles; choosing one lists the published editions that
 * got it. The definitions come from taxonomy.ts, the same source as the
 * editions and the share images.
 */
export function VerdictGuide({ byVerdict }: { byVerdict: Partial<Record<Verdict, { slug: string; label: string }[]>> }) {
  const [selected, setSelected] = useState<Verdict | null>(null);
  const hits = selected ? (byVerdict[selected] ?? []) : [];

  return (
    <div className="flex flex-col gap-4">
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {VERDICTS.map((v) => {
          const on = selected === v.value;
          return (
            <li key={v.value}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => setSelected(on ? null : v.value)}
                className={cn(
                  "flex h-full w-full flex-col items-start gap-3 rounded-2xl border-2 bg-care-surface p-4 text-left transition-colors active:scale-[0.98]",
                  on ? "" : "border-care-line hover:border-care-ink-soft/50"
                )}
                style={on ? { borderColor: VERDICT_STYLE[v.value].fill } : undefined}
              >
                <VerdictStamp verdict={v.value} size="sm" tilt={false} />
                <span className="text-sm leading-relaxed text-care-ink-soft">{v.meaning}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p aria-live="polite" className="min-h-6 text-[0.95rem] text-care-ink">
        {selected &&
          (hits.length === 0 ? (
            <span className="text-care-ink-soft">No edition has this verdict yet.</span>
          ) : (
            <>
              <span className="text-care-ink-soft">Editions with this verdict: </span>
              {hits.map((h, i) => (
                <span key={h.slug}>
                  {i > 0 && ", "}
                  <Link href={`/learn/${h.slug}`} className="font-semibold text-care-accent hover:text-care-ink">
                    {h.label}
                  </Link>
                </span>
              ))}
            </>
          ))}
      </p>
    </div>
  );
}
