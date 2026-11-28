import Link from "next/link";
import { IconArrowRight, IconCircleCheck } from "@tabler/icons-react";

import { ContentBlocks } from "@/components/learn/content-blocks";
import { GuideCard } from "@/components/learn/guide-card";
import { ReadingProgress } from "@/components/learn/reading-progress";
import { ReviewedBy, formatLearnDate } from "@/components/learn/reviewed-by";
import { readingLabel } from "@/lib/learning/reading";
import { STAGES } from "@/lib/learning/taxonomy";
import type { RealLearningArticle } from "@/lib/learning/queries";
import { SITE_URL } from "@/lib/seo/metadata";
import { cn } from "@/lib/utils";
import { mythFont } from "./font";
import { MythOrFact } from "./myth-or-fact";
import { VerdictCard } from "./verdict-card";

export const editionLabel = (n: number | null) => (n ? `Edition ${String(n).padStart(2, "0")}` : "Myth Debugged");

/** The series wordmark: MYTH (struck through) DEBUGGED. */
export function MythWordmark({ size = "sm" }: { size?: "sm" | "lg" }) {
  if (size === "sm") {
    return (
      <span className="font-[family-name:var(--font-myth)] text-lg font-extrabold tracking-tight">
        MYTH <span className="text-care-amber">DEBUGGED.</span>
      </span>
    );
  }
  return (
    <span className="flex flex-col font-[family-name:var(--font-myth)] leading-[0.86] font-extrabold tracking-[-0.03em]">
      <span className="relative w-fit text-[4.5rem] text-care-ink sm:text-[6.5rem] md:text-[8rem]">
        MYTH
        <span aria-hidden className="absolute top-[52%] -right-2.5 -left-1.5 h-2.5 -rotate-[4deg] rounded-md bg-[#e0705a] md:h-3" />
      </span>
      <span className="text-[3.6rem] text-care-amber sm:text-[5.25rem] md:text-[6.5rem]">DEBUGGED.</span>
    </span>
  );
}

/**
 * A Myth Debugged edition: series bar, headline as a speech bubble, the
 * "Myth or Fact?" quiz, the body on the light reading panel, the verdict,
 * and where to go next. Used by /learn/[slug] when the article's format is
 * Myth Debugged.
 */
export function MythEdition({
  article,
  related,
  nextEdition,
}: {
  article: RealLearningArticle;
  related: RealLearningArticle[];
  nextEdition: RealLearningArticle | null;
}) {
  const pageUrl = `${SITE_URL}/learn/${article.slug}`;
  const shareHref = `https://wa.me/?text=${encodeURIComponent(`${article.title} ${pageUrl}`)}`;
  const stageText = STAGES.filter((s) => article.stages.includes(s.value))
    .map((s) => s.range)
    .join(", ");

  return (
    <div className={cn("care-theme", mythFont.variable)}>
      <ReadingProgress />

      <div className="mx-auto flex max-w-[900px] flex-col gap-8 px-5 pt-10 pb-16 md:px-6 md:pt-14">
        <header className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link href="/learn/myth-debugged" className="text-care-ink hover:opacity-80">
              <MythWordmark />
            </Link>
            <Link href="/learn" className="text-sm text-care-accent hover:text-care-ink">
              Learning Center
            </Link>
          </div>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-care-ink-faint">
            <span className="font-[family-name:var(--font-myth)] font-extrabold tracking-[0.08em] text-care-amber">
              {editionLabel(article.edition).toUpperCase()}
            </span>
            {article.categoryName && <span>{article.categoryName}</span>}
            {stageText && <span>For ages {stageText}</span>}
            <span>{readingLabel(article.body, article.readTime)}</span>
          </p>
          <h1 className="rounded-[2rem] rounded-bl-md bg-care-ink px-6 py-6 font-[family-name:var(--font-myth)] text-[2.1rem] leading-[1.04] font-extrabold tracking-[-0.02em] text-care-bg sm:px-8 sm:py-7 md:text-5xl">
            {article.title}
          </h1>
          {article.reviewedBy && (
            <p className="flex items-center gap-2 text-sm text-care-sage-bright">
              <IconCircleCheck size={16} stroke={2} aria-hidden />
              Checked by {article.reviewedBy}
              {article.reviewedOn ? ` · ${formatLearnDate(article.reviewedOn)}` : ""}
            </p>
          )}
        </header>

        {article.quiz && (
          <MythOrFact
            claim={article.quiz.question}
            options={article.quiz.options}
            why={article.quiz.why}
            edition={article.edition}
          />
        )}

        <article className="learn-paper rounded-[1.75rem] px-6 py-8 sm:px-10 sm:py-10 md:px-12">
          <ContentBlocks blocks={article.body} />
          <ReviewedBy article={article} heading="Who checked this" />
          <p className="mt-10 border-t border-border pt-6 text-xs leading-relaxed text-ink-soft">
            Myth Debugged is general information, not a diagnosis or medical advice. If you&apos;re worried about your
            child, the next step is a conversation with a qualified professional.
          </p>
        </article>

        {article.verdict && (
          <VerdictCard
            verdict={article.verdict}
            note={article.verdictNote}
            shareHref={shareHref}
            imageHref={`/api/og/myth/${article.slug}`}
            edition={article.edition}
          />
        )}

        <section aria-labelledby="explore-heading" className="flex flex-col gap-5">
          <h2 id="explore-heading" className="font-[family-name:var(--font-myth)] text-2xl font-extrabold text-care-ink">
            Keep exploring
          </h2>
          {nextEdition && (
            <Link
              href={`/learn/${nextEdition.slug}`}
              className="group flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-care-line bg-care-surface p-6 hover:bg-care-raised"
            >
              <span className="flex flex-col gap-1">
                <span className="text-xs tracking-[0.1em] text-care-ink-faint uppercase">
                  Next: {editionLabel(nextEdition.edition)}
                </span>
                <span className="font-[family-name:var(--font-myth)] text-xl font-bold text-care-ink">{nextEdition.title}</span>
              </span>
              <IconArrowRight size={22} stroke={2} aria-hidden className="text-care-amber transition-transform group-hover:translate-x-1" />
            </Link>
          )}
          {related.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-3">
              {related.map((item) => (
                <GuideCard
                  key={item.slug}
                  compact
                  guide={{
                    href: `/learn/${item.slug}`,
                    title: item.title,
                    categoryName: item.categoryName,
                    imageUrl: item.imageUrl,
                    metaLabel: readingLabel(item.body, item.readTime),
                    reviewed: Boolean(item.reviewedBy),
                  }}
                />
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-care-accent-deep p-6 text-white">
            <span className="flex flex-col gap-1">
              <span className="font-serif text-xl">Still unsure about your child?</span>
              <span className="text-sm text-white/90">A verified therapist can look at the whole picture with you.</span>
            </span>
            <Link href="/search" className="rounded-full bg-care-bg px-5 py-2.5 text-sm font-semibold text-care-ink">
              Find a therapist
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
