import Image from "next/image";
import Link from "next/link";

import { VerdictStamp } from "@/components/learn/myth/verdict-stamp";
import type { RealLearningArticle } from "@/lib/learning/queries";
import { readingLabel } from "@/lib/learning/reading";
import { cn } from "@/lib/utils";

export type EditionSummary = Pick<
  RealLearningArticle,
  "slug" | "title" | "excerpt" | "edition" | "verdict" | "categoryName" | "body" | "readTime" | "imageUrl"
>;

export const editionNumber = (n: number | null) => (n ? String(n).padStart(2, "0") : "");

/**
 * An edition's cover: its illustration when the article has one, otherwise a
 * typographic cover (the edition number pressed into the surface, with the
 * verdict stamp), so a card never shows an empty frame.
 */
function EditionCover({ edition, sizes, large }: { edition: EditionSummary; sizes: string; large?: boolean }) {
  if (edition.imageUrl) {
    return (
      <div className={cn("relative w-full overflow-hidden bg-care-raised", large ? "h-full min-h-64" : "aspect-[16/10]")}>
        <Image src={edition.imageUrl} alt="" fill sizes={sizes} className="object-cover" />
        {edition.verdict && (
          <span className="absolute top-4 right-4">
            <VerdictStamp verdict={edition.verdict} size="sm" />
          </span>
        )}
      </div>
    );
  }
  return (
    <div
      className={cn(
        "relative flex w-full shrink-0 items-end overflow-hidden bg-care-raised",
        large ? "h-full min-h-64 p-7" : "aspect-[16/10] p-5"
      )}
    >
      <span
        aria-hidden
        className={cn(
          "font-[family-name:var(--font-myth)] leading-[0.8] font-extrabold tracking-[-0.04em] text-care-bg",
          large ? "text-[9rem] md:text-[11rem]" : "text-[6.5rem]"
        )}
      >
        {editionNumber(edition.edition)}
      </span>
      {edition.verdict && (
        <span className={cn("absolute", large ? "top-7 right-7" : "top-5 right-5")}>
          <VerdictStamp verdict={edition.verdict} size={large ? "md" : "sm"} />
        </span>
      )}
    </div>
  );
}

function Meta({ edition, latest }: { edition: EditionSummary; latest?: boolean }) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold tracking-[0.12em] uppercase">
      <span className="font-[family-name:var(--font-myth)] font-extrabold text-care-amber">
        {latest ? "Latest · " : ""}Edition {editionNumber(edition.edition)}
      </span>
      {edition.categoryName && <span className="text-care-ink-faint">{edition.categoryName}</span>}
    </span>
  );
}

/** The newest edition, large, at the top of the editions section. */
export function FeaturedEdition({ edition }: { edition: EditionSummary }) {
  return (
    <Link
      href={`/learn/${edition.slug}`}
      className="group grid grid-cols-1 overflow-hidden rounded-[1.25rem] border border-care-line bg-care-surface transition-colors hover:border-care-amber/50 md:grid-cols-[1.1fr_1fr]"
    >
      <EditionCover edition={edition} sizes="(min-width: 768px) 640px, 100vw" large />
      <span className="flex flex-col gap-4 p-7 md:p-9">
        <Meta edition={edition} latest />
        <span className="font-serif text-[1.85rem] leading-[1.12] font-semibold text-balance text-care-ink md:text-[2.4rem]">
          {edition.title}
        </span>
        <span className="leading-relaxed text-care-ink-soft">{edition.excerpt}</span>
        <span className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-sm">
          <span className="text-care-ink-faint">{readingLabel(edition.body, edition.readTime)}</span>
          <span className="ml-auto font-semibold text-care-accent group-hover:text-care-ink">Read the edition →</span>
        </span>
      </span>
    </Link>
  );
}

/** Every other edition, in the grid under the featured one. */
export function EditionCard({ edition }: { edition: EditionSummary }) {
  return (
    <Link
      href={`/learn/${edition.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-care-line bg-care-surface transition-colors hover:border-care-amber/50"
    >
      <EditionCover edition={edition} sizes="(min-width: 1024px) 300px, (min-width: 640px) 50vw, 100vw" />
      <span className="flex flex-1 flex-col gap-2.5 p-5">
        <Meta edition={edition} />
        <span className="font-serif text-[1.35rem] leading-snug font-semibold text-balance text-care-ink">
          {edition.title}
        </span>
        <span className="mt-auto pt-2 text-sm text-care-ink-faint">{readingLabel(edition.body, edition.readTime)}</span>
      </span>
    </Link>
  );
}
