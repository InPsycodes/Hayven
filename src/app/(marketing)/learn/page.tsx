import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { IconX } from "@tabler/icons-react";

import { canonicalFor, NOINDEX_FOLLOW } from "@/lib/seo/metadata";

import { AudienceToggle } from "@/components/learn/audience-toggle";
import { GuideGrid, type GuideGridItem } from "@/components/learn/guide-grid";
import { LearnCta } from "@/components/learn/learn-cta";
import {
  EssentialReading,
  FeaturedStory,
  LearnSearch,
  MythPromo,
  PathsSection,
  PathsTeaser,
  StageGrid,
  StartPointGrid,
  TopicTiles,
} from "@/components/learn/landing-sections";
import { blocksPlainText } from "@/lib/learning/blocks";
import { readingLabel } from "@/lib/learning/reading";
import { getPublishedPaths } from "@/lib/learning/paths";
import {
  START_POINTS,
  STAGES,
  formatLabel,
  isFormat,
  isStage,
  isStartPoint,
  type LearnStartPoint,
} from "@/lib/learning/taxonomy";
import {
  getRealLearningArticles,
  getRealLearningCategories,
  getRealFeaturedLearningArticle,
  type LearningAudience,
  type RealLearningArticle,
} from "@/lib/learning/queries";

interface LearnPageProps {
  searchParams: Promise<{ category?: string; audience?: string; start?: string; stage?: string; q?: string; format?: string }>;
}

const LEARN_TITLE = "Learning Center: Child Development Guides for Nigerian Families";
const LEARN_DESCRIPTION =
  "Trusted, therapist-reviewed guidance on child development: milestones, early signs, practical activities at home, and when to seek professional support.";

export async function generateMetadata({ searchParams }: LearnPageProps): Promise<Metadata> {
  const { category, audience, start, stage, q, format } = await searchParams;
  const filtered = Boolean(category || audience || start || stage || q || format);
  return {
    title: LEARN_TITLE,
    description: LEARN_DESCRIPTION,
    alternates: canonicalFor("/learn"),
    robots: filtered ? NOINDEX_FOLLOW : undefined,
    openGraph: { title: LEARN_TITLE, description: LEARN_DESCRIPTION },
  };
}

const POPULAR_SEARCHES = ["talking", "sensory", "school", "first session"];

/** Every word of the query must appear somewhere in the article. */
function matchesQuery(article: RealLearningArticle, q: string): boolean {
  const haystack = `${article.title} ${article.excerpt} ${blocksPlainText(article.body)}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

export default async function LearnPage({ searchParams }: LearnPageProps) {
  const params = await searchParams;
  const audience: LearningAudience = params.audience === "therapist" ? "therapist" : "parent";

  const [articles, categories, featured, paths] = await Promise.all([
    getRealLearningArticles(audience),
    getRealLearningCategories(audience),
    getRealFeaturedLearningArticle(audience),
    audience === "parent" ? getPublishedPaths() : Promise.resolve([]),
  ]);

  const start = audience === "parent" && isStartPoint(params.start) ? params.start : undefined;
  const stage = audience === "parent" && isStage(params.stage) ? params.stage : undefined;
  const category = params.category && params.category !== "All" ? params.category : undefined;
  const q = params.q?.trim() ? params.q.trim().slice(0, 100) : undefined;
  const format = isFormat(params.format) ? params.format : undefined;

  // A filtered view is a plain results page; the full landing only shows unfiltered.
  let filterLabel: string | undefined;
  let results = articles;
  if (q) {
    results = results.filter((a) => matchesQuery(a, q));
    filterLabel = `Results for “${q}”`;
  } else if (format) {
    results = results.filter((a) => a.format === format);
    filterLabel = formatLabel(format);
  } else if (start) {
    results = results.filter((a) => a.startPoint === start);
    filterLabel = START_POINTS.find((p) => p.value === start)!.label;
  } else if (stage) {
    results = results.filter((a) => a.stages.includes(stage));
    const s = STAGES.find((x) => x.value === stage)!;
    filterLabel = `${s.label} (${s.range})`;
  } else if (category) {
    results = results.filter((a) => a.categoryName === category);
    filterLabel = category;
  }

  // The featured article sits in the hero, so it's left out of the lists and counts below.
  const pool = featured ? articles.filter((a) => a.slug !== featured.slug) : articles;

  const startCounts = Object.fromEntries(
    START_POINTS.map((p) => [p.value, articles.filter((a) => a.startPoint === p.value).length])
  ) as Record<LearnStartPoint, number>;
  const stageCounts = Object.fromEntries(
    STAGES.map((s) => [s.value, articles.filter((a) => a.stages.includes(s.value)).length])
  );
  const topics = categories
    .map((c) => {
      const inTopic = articles.filter((a) => a.categoryName === c.name);
      return { name: c.name, count: inTopic.length, imageUrl: inTopic.find((a) => a.imageUrl)?.imageUrl ?? null };
    })
    .filter((t) => t.count > 0);

  const clearHref = audience === "therapist" ? "/learn?audience=therapist" : "/learn";
  const isTherapist = audience === "therapist";

  return (
    <div className="care-theme">
      <div className="mx-auto flex w-full max-w-7xl flex-col px-6 pt-12 pb-16 md:px-10 md:pt-16">
        {/* Hero */}
        <section className="flex flex-col gap-10 lg:flex-row lg:items-stretch">
          <div className="flex flex-1 flex-col justify-center gap-5">
            <span className="text-xs font-semibold tracking-[0.16em] text-care-accent uppercase">Learning Center</span>
            <h1 className="max-w-xl font-serif text-[2.1rem] leading-[1.08] text-care-ink md:text-5xl">
              {isTherapist
                ? "Sharpen your practice, one focused read at a time."
                : "Every child develops differently. Understanding their journey starts here."}
            </h1>
            <p className="max-w-lg text-[1.0625rem] leading-relaxed text-care-ink-soft">
              {isTherapist
                ? "Practical guidance on assessment, documentation, and working with families on Hayven."
                : "Trusted guidance, practical activities and expert knowledge to help you support your child's development, reviewed by therapists."}
            </p>
            {!isTherapist && (
              <>
                <LearnSearch defaultValue={q} className="max-w-xl" />
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-care-ink-faint">
                  <span>Popular:</span>
                  {POPULAR_SEARCHES.map((term) => (
                    <Link
                      key={term}
                      href={`/learn?q=${encodeURIComponent(term)}`}
                      className="text-care-accent underline underline-offset-2 hover:text-care-ink"
                    >
                      {term}
                    </Link>
                  ))}
                </p>
              </>
            )}
            <div className="max-w-xs">
              <Suspense>
                <AudienceToggle active={audience} />
              </Suspense>
            </div>
          </div>
          {featured && !filterLabel && (
            <div className="flex-1">
              <FeaturedStory article={featured} />
            </div>
          )}
        </section>

        {filterLabel ? (
          <section aria-labelledby="results-heading" className="mt-14">
            <div className="mb-6 flex flex-wrap items-center gap-3">
              <h2 id="results-heading" className="font-serif text-2xl text-care-ink md:text-3xl">
                {filterLabel}
              </h2>
              <Link
                href={clearHref}
                className="inline-flex items-center gap-1 rounded-full border border-care-line px-3 py-1 text-sm text-care-ink-soft hover:text-care-ink"
              >
                <IconX size={14} stroke={2} aria-hidden />
                Clear
              </Link>
            </div>
            <GuideGrid guides={results.map(toGuideItem)} />
          </section>
        ) : (
          <>
            {!isTherapist && (
              <>
                <section aria-labelledby="start-heading" className="mt-16">
                  <h2 id="start-heading" className="mb-6 font-serif text-2xl text-care-ink md:text-3xl">
                    Where would you like to start?
                  </h2>
                  <StartPointGrid counts={startCounts} />
                </section>

                {paths.length > 0 ? (
                  <section aria-labelledby="paths-heading" className="mt-12">
                    <PathsSection paths={paths} />
                  </section>
                ) : (
                  <section className="mt-12">
                    <PathsTeaser />
                  </section>
                )}

                <section aria-label="Myth Debugged" className="mt-6">
                  <MythPromo />
                </section>

                <section aria-labelledby="stage-heading" className="mt-16">
                  <h2 id="stage-heading" className="mb-6 font-serif text-2xl text-care-ink md:text-3xl">
                    Explore by developmental stage
                  </h2>
                  <StageGrid counts={stageCounts} />
                </section>

                {pool.length > 0 && (
                  <section aria-labelledby="essential-heading" className="mt-16">
                    <h2 id="essential-heading" className="mb-6 font-serif text-2xl text-care-ink md:text-3xl">
                      Essential reading
                    </h2>
                    <EssentialReading articles={pool.slice(0, 5)} />
                  </section>
                )}
              </>
            )}

            {topics.length > 0 && (
              <section aria-labelledby="topics-heading" className="mt-16">
                <h2 id="topics-heading" className="mb-6 font-serif text-2xl text-care-ink md:text-3xl">
                  {isTherapist ? "Browse by topic" : "Understanding conditions and topics"}
                </h2>
                <TopicTiles topics={topics} audience={audience} />
              </section>
            )}

            <section aria-labelledby="all-heading" className="mt-16">
              <h2 id="all-heading" className="mb-5 font-serif text-2xl text-care-ink md:text-3xl">
                All guides
              </h2>
              <GuideGrid guides={pool.map(toGuideItem)} />
            </section>
          </>
        )}

        {!isTherapist && (
          <section className="mt-16">
            <LearnCta
              tone="accent"
              heading="Reading helps. Talking to someone helps more."
              body="Take the 2-minute quiz and we'll point you to the right guides and a verified therapist who fits."
              primary={{ href: "/needs-assessment", label: "Take the quiz" }}
              secondary={{ href: "/search", label: "Find a therapist" }}
            />
          </section>
        )}
      </div>
    </div>
  );
}

function toGuideItem(article: RealLearningArticle): GuideGridItem {
  return {
    key: article.slug,
    href: `/learn/${article.slug}`,
    title: article.title,
    categoryName: article.categoryName,
    imageUrl: article.imageUrl,
    metaLabel: readingLabel(article.body, article.readTime),
    reviewed: Boolean(article.reviewedBy),
    searchText: `${article.title} ${article.excerpt}`.toLowerCase(),
  };
}
