import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { IconArrowRight, IconBrandWhatsapp, IconCircleCheck, IconClock } from "@tabler/icons-react";

import { ContentBlocks } from "@/components/learn/content-blocks";
import { ReviewedBy, formatLearnDate } from "@/components/learn/reviewed-by";
import { PathStepButton } from "@/components/learn/path-step-button";
import { getSession } from "@/lib/auth/session";
import { getCompletedStepIds, getPublishedPathBySlug } from "@/lib/learning/paths";
import { GuideCard } from "@/components/learn/guide-card";
import { LearnCta } from "@/components/learn/learn-cta";
import { ReadingProgress } from "@/components/learn/reading-progress";
import { headingAnchors } from "@/lib/learning/blocks";
import { readingLabel } from "@/lib/learning/reading";
import { MYTH_FORMAT, STAGES, formatLabel } from "@/lib/learning/taxonomy";
import {
  getMythEditions,
  getRealLearningArticleBySlug,
  getRelatedLearningArticles,
  type RealLearningArticle,
} from "@/lib/learning/queries";
import { MythEdition } from "@/components/learn/myth/myth-edition";
import { getArticleSchema } from "@/lib/seo/article-schema";
import { safeJsonLdStringify } from "@/lib/seo/json-ld";
import { canonicalFor, SITE_URL } from "@/lib/seo/metadata";
import { getBreadcrumbSchema } from "@/lib/seo/breadcrumb-schema";

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
  /** ?path=<slug> when the article was opened as a step of a Learning Path. */
  searchParams: Promise<{ path?: string }>;
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getRealLearningArticleBySlug(slug);
  if (!article) return {};

  return {
    title: article.title,
    description: article.excerpt,
    alternates: canonicalFor(`/learn/${slug}`),
    openGraph: {
      title: article.title,
      description: article.excerpt,
      type: "article",
      // A Myth Debugged edition's preview is its generated verdict image.
      ...(article.format === MYTH_FORMAT && article.verdict
        ? { images: [{ url: `/api/og/myth/${article.slug}`, width: 1200, height: 630, alt: article.title }] }
        : article.imageUrl
          ? { images: [{ url: article.imageUrl }] }
          : {}),
    },
  };
}

export default async function ArticlePage({ params, searchParams }: ArticlePageProps) {
  const { slug } = await params;
  const { path: pathSlug } = await searchParams;
  const article = await getRealLearningArticleBySlug(slug);
  if (!article) notFound();

  if (article.format === MYTH_FORMAT) {
    const [related, editions] = await Promise.all([getRelatedLearningArticles(article), getMythEditions()]);
    const at = editions.findIndex((e) => e.id === article.id);
    return (
      <>
        <ArticleJsonLd article={article} />
        <MythEdition
          article={article}
          related={related.filter((r) => r.format !== MYTH_FORMAT)}
          nextEdition={at !== -1 ? (editions[at + 1] ?? null) : null}
        />
      </>
    );
  }

  const [related, path, session] = await Promise.all([
    getRelatedLearningArticles(article),
    pathSlug ? getPublishedPathBySlug(pathSlug) : Promise.resolve(null),
    getSession(),
  ]);
  // Only when this article really is a step of that path.
  const stepIndex = path ? path.steps.findIndex((s) => s.articleId === article.id) : -1;
  const step = path && stepIndex !== -1 ? path.steps[stepIndex] : null;
  const nextStep = path && step ? (path.steps[stepIndex + 1] ?? null) : null;
  const stepDone = step && session ? (await getCompletedStepIds(session.userId, [step.id])).has(step.id) : false;
  const readTime = readingLabel(article.body, article.readTime);
  const anchors = headingAnchors(article.body);
  const isTherapist = article.audience === "therapist";
  const backHref = isTherapist ? "/learn?audience=therapist" : "/learn";
  const stageText = STAGES.filter((s) => article.stages.includes(s.value))
    .map((s) => s.range)
    .join(", ");
  const shareHref = `https://wa.me/?text=${encodeURIComponent(`${article.title} ${SITE_URL}/learn/${article.slug}`)}`;

  return (
    <div className="care-theme">
      <ReadingProgress />
      <ArticleJsonLd article={article} />

      {/* Hero */}
      <header className="mx-auto flex max-w-[1200px] flex-col gap-10 px-6 pt-10 pb-10 md:px-10 lg:flex-row lg:items-center lg:px-12 lg:pt-14 xl:px-16">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <nav aria-label="Breadcrumb" className="text-sm text-care-ink-faint">
            <Link href={backHref} className="text-care-accent hover:text-care-ink">
              Learning Center
            </Link>
            {article.categoryName && (
              <>
                <span aria-hidden> / </span>
                <span>{article.categoryName}</span>
              </>
            )}
          </nav>
          {path && step && (
            <Link
              href={`/learn/paths/${path.slug}`}
              className="w-fit rounded-full border border-care-line bg-care-raised px-3.5 py-1.5 text-sm text-care-ink hover:border-care-accent/50"
            >
              <span className="font-semibold text-care-sage-bright">
                Step {stepIndex + 1} of {path.steps.length}
              </span>{" "}
              in {path.title}
            </Link>
          )}
          {article.format && (
            <Link
              href={`/learn?format=${article.format}`}
              className="w-fit text-xs font-semibold tracking-[0.16em] text-care-accent uppercase hover:text-care-ink"
            >
              {formatLabel(article.format)}
            </Link>
          )}
          <h1 className="max-w-3xl font-serif text-[1.85rem] leading-tight text-care-ink sm:text-4xl md:text-[2.75rem]">
            {article.title}
          </h1>
          <p className="max-w-2xl text-lg leading-relaxed text-care-ink-soft">{article.excerpt}</p>
          <p className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-care-ink-faint">
            <span className="flex items-center gap-1.5">
              <IconClock size={15} stroke={1.75} aria-hidden />
              {readTime}
            </span>
            {stageText && <span>Ages {stageText}</span>}
            {article.reviewedBy && (
              <span className="flex items-center gap-1.5 text-care-sage-bright">
                <IconCircleCheck size={15} stroke={1.75} aria-hidden />
                {article.reviewedOn ? `Reviewed ${formatLearnDate(article.reviewedOn)}` : "Therapist-reviewed"}
              </span>
            )}
          </p>
        </div>
        {article.imageUrl && (
          <div className="relative aspect-[3/2] w-full shrink-0 overflow-hidden rounded-3xl lg:w-[440px]">
            <Image
              src={article.imageUrl}
              alt=""
              fill
              priority
              sizes="(min-width: 1024px) 440px, 100vw"
              className="photo-treatment object-cover"
            />
          </div>
        )}
      </header>

      {/* Body: a light reading panel (.learn-paper) beside a dark "on this
          page" column. Below lg the aside stacks above the panel. */}
      <div className="mx-auto max-w-[1200px] px-4 pb-12 sm:px-6 md:px-10 lg:px-12 xl:px-16">
        <div className="grid gap-8 lg:grid-cols-[230px_1fr] lg:items-start lg:gap-12">
          <aside className="flex flex-col gap-5 lg:sticky lg:top-24">
            {anchors.length >= 2 && (
              <nav aria-label="On this page" className="flex flex-col gap-1">
                <p className="mb-2 text-xs font-semibold tracking-[0.12em] text-care-accent uppercase">On this page</p>
                {anchors.map((a) => (
                  <a
                    key={a.id}
                    href={`#${a.id}`}
                    className="rounded-lg px-3 py-2 text-sm text-care-ink-soft transition-colors hover:bg-care-raised hover:text-care-ink"
                  >
                    {a.text}
                  </a>
                ))}
              </nav>
            )}
            <a
              href={shareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-fit items-center gap-2 rounded-full border border-care-line px-4 py-2 text-sm text-care-ink transition-colors hover:bg-care-raised"
            >
              <IconBrandWhatsapp size={17} stroke={1.75} aria-hidden />
              Share on WhatsApp
            </a>
          </aside>

          <article className="learn-paper min-w-0 rounded-3xl px-6 py-8 sm:px-10 sm:py-10 lg:max-w-[760px] lg:px-12 lg:py-12">
            <ContentBlocks blocks={article.body} lead />

            <ReviewedBy article={article} />

            <p className="mt-10 border-t border-border pt-6 text-xs leading-relaxed text-ink-soft">
              This guide is general information, not a diagnosis or medical advice. If you&apos;re worried about your
              child, the next step is a conversation with a qualified therapist.
            </p>
          </article>
        </div>
      </div>

      <div className="mx-auto max-w-[1200px] px-6 pb-16 md:px-10 lg:px-12 xl:px-16">
        {path && step && (
          <section
            aria-label="Your Learning Path"
            className="mb-10 flex flex-col gap-4 rounded-3xl border border-care-line bg-care-raised p-6 sm:flex-row sm:items-center sm:justify-between md:p-8"
          >
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold tracking-[0.12em] text-care-sage-bright uppercase">
                {nextStep ? `Next in your path · step ${stepIndex + 2} of ${path.steps.length}` : "Last step of your path"}
              </span>
              <span className="font-serif text-xl leading-snug text-care-ink">
                {nextStep ? nextStep.title : `You've reached the end of ${path.title}`}
              </span>
            </div>
            {session ? (
              <PathStepButton
                stepId={step.id}
                initialDone={stepDone}
                nextHref={nextStep ? `/learn/${nextStep.slug}?path=${path.slug}` : `/learn/paths/${path.slug}`}
                nextLabel={nextStep ? "Next step" : "Back to the path"}
              />
            ) : (
              <Link
                href={nextStep ? `/learn/${nextStep.slug}?path=${path.slug}` : `/learn/paths/${path.slug}`}
                className="inline-flex w-fit items-center gap-2 rounded-full bg-care-accent-deep px-5 py-2.5 text-sm font-semibold text-white"
              >
                {nextStep ? "Next step" : "Back to the path"}
                <IconArrowRight size={15} stroke={2} aria-hidden />
              </Link>
            )}
          </section>
        )}

        {related.length > 0 && (
          <section aria-labelledby="keep-reading" className="mb-10">
            <h2 id="keep-reading" className="mb-5 font-serif text-2xl text-care-ink">
              Keep reading
            </h2>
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
          </section>
        )}

        {isTherapist ? (
          <LearnCta
            tone="accent"
            heading="More for your practice"
            body="Structured courses with completion tracking live in your therapist dashboard."
            primary={{ href: "/therapist/learn", label: "Open the course library" }}
            secondary={{ href: "/learn?audience=therapist", label: "More guides" }}
          />
        ) : (
          <LearnCta
            tone="accent"
            heading="Want someone to look with you?"
            body="Book a verified therapist in Lagos, or take the 2-minute matching quiz to find the right fit."
            primary={{ href: "/search", label: "Find a therapist" }}
            secondary={{ href: "/needs-assessment", label: "Take the quiz" }}
          />
        )}
      </div>
    </div>
  );
}

/** Article and breadcrumb structured data, shared by both article layouts. */
function ArticleJsonLd({ article }: { article: RealLearningArticle }) {
  return (
    <>
      {/* Admin-authored content (see /admin/learning), not user input --
          still run through safeJsonLdStringify for consistency with the
          rest of this codebase's structured data. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(getArticleSchema(article)) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: safeJsonLdStringify(
            getBreadcrumbSchema([
              { name: "Home", path: "/" },
              { name: "Learning Center", path: "/learn" },
              { name: article.title, path: `/learn/${article.slug}` },
            ])
          ),
        }}
      />
    </>
  );
}
