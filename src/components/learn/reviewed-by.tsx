import { IconCircleCheck } from "@tabler/icons-react";

import type { RealLearningArticle } from "@/lib/learning/queries";

/** "2026-11-20" -> "20 November 2026". Dates are calendar dates, so read them in UTC. */
export function formatLearnDate(iso: string): string {
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * "Who reviewed this": reviewer, credentials, dates and sources. Rendered
 * inside the light reading panel of articles and Myth Debugged editions;
 * nothing shows until an article has a reviewer.
 */
export function ReviewedBy({
  article,
  heading = "Who reviewed this",
}: {
  article: Pick<
    RealLearningArticle,
    "reviewedBy" | "reviewerCredentials" | "publishedAt" | "reviewedOn" | "nextReviewOn" | "sources"
  >;
  heading?: string;
}) {
  // Without a reviewer the section still lists the sources, under a plain
  // "Sources" heading, and never claims a review that hasn't happened.
  if (!article.reviewedBy && article.sources.length === 0) return null;
  return (
    <section
      aria-labelledby="reviewed-heading"
      className="mt-10 flex flex-col gap-3 rounded-2xl bg-ivory/60 px-6 py-5 text-sm leading-relaxed text-ink-soft"
    >
      <h2 id="reviewed-heading" className="text-xs font-semibold tracking-[0.1em] text-rust-dark uppercase">
        {article.reviewedBy ? heading : "Sources"}
      </h2>
      {article.reviewedBy && (
        <p className="flex items-start gap-3">
          <IconCircleCheck size={20} stroke={1.75} className="mt-0.5 shrink-0 text-success-text" aria-hidden />
          <span>
            <span className="block font-semibold text-charcoal">{article.reviewedBy}</span>
            {article.reviewerCredentials && <span className="block">{article.reviewerCredentials}</span>}
          </span>
        </p>
      )}
      {article.reviewedBy && (article.publishedAt || article.reviewedOn || article.nextReviewOn) && (
        <p>
          {[
            article.publishedAt && `Published ${formatLearnDate(article.publishedAt)}`,
            article.reviewedOn && `Clinically reviewed ${formatLearnDate(article.reviewedOn)}`,
            article.nextReviewOn && `Next review ${formatLearnDate(article.nextReviewOn)}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      {article.sources.length > 0 && (
        <details>
          <summary className="cursor-pointer font-semibold text-charcoal">Sources ({article.sources.length})</summary>
          <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5">
            {article.sources.map((source, i) => (
              <li key={i}>{source}</li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}
