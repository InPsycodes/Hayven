import Link from "next/link";
import Image from "next/image";
import {
  IconArrowRight,
  IconBook2,
  IconHeartHandshake,
  IconHome,
  IconPlant2,
  IconRoute,
  IconSearch,
} from "@tabler/icons-react";
import type { ComponentType } from "react";
import type { IconProps } from "@tabler/icons-react";

import { Icon } from "@/components/ui/icon";
import { GuideCover } from "@/components/learn/guide-card";
import { LEARN_TOPIC_META } from "@/content/marketing/learn-topics";
import { START_POINTS, STAGES, type LearnStartPoint } from "@/lib/learning/taxonomy";
import { readingLabel } from "@/lib/learning/reading";
import type { RealLearningArticle } from "@/lib/learning/queries";
import type { LearningPath } from "@/lib/learning/paths";
import { mythFont } from "@/components/learn/myth/font";

/**
 * Sections of the warm-dark /learn landing page (Learning Center v2). All
 * render inside the page's .care-theme wrapper, so they use the care-* tokens
 * directly; GuideCard and GuideCover pick the dark values up from the theme.
 */

const START_ICONS: Record<LearnStartPoint, ComponentType<IconProps>> = {
  development: IconPlant2,
  conditions: IconBook2,
  activities: IconHome,
  support: IconHeartHandshake,
};

const cardClass =
  "group flex flex-col gap-3 rounded-[1.25rem] border border-care-line bg-care-surface p-5 transition-colors hover:border-care-accent/50 hover:bg-care-raised";

export function LearnSearch({ defaultValue, className = "" }: { defaultValue?: string; className?: string }) {
  return (
    <form
      role="search"
      action="/learn"
      className={`flex items-center gap-2 rounded-full border border-care-line bg-care-surface py-1.5 pr-1.5 pl-5 focus-within:border-care-accent/60 ${className}`}
    >
      <IconSearch size={18} stroke={2} className="shrink-0 text-care-ink-faint" aria-hidden />
      <label htmlFor="learn-q" className="sr-only">
        Search guides
      </label>
      <input
        id="learn-q"
        type="search"
        name="q"
        defaultValue={defaultValue}
        placeholder="Try: my child isn't talking yet"
        className="h-11 min-w-0 flex-1 bg-transparent text-[0.9375rem] text-care-ink outline-none placeholder:text-care-ink-faint"
      />
      <button
        type="submit"
        className="h-11 shrink-0 rounded-full bg-care-accent-deep px-5 text-sm font-semibold text-white transition-colors hover:bg-care-accent-deep/85"
      >
        Search
      </button>
    </form>
  );
}

export function FeaturedStory({ article }: { article: RealLearningArticle }) {
  return (
    <Link
      href={`/learn/${article.slug}`}
      className="group relative flex min-h-[340px] overflow-hidden rounded-3xl border border-care-line bg-care-surface md:min-h-[420px]"
    >
      {/* An article without its own illustration borrows the site's family
          photo: the hero is the first thing on the page, and a topic-name
          cover would sit behind the title text here. */}
      <Image
        src={article.imageUrl ?? "/images/about-family-session.webp"}
        alt=""
        fill
        priority
        sizes="(min-width: 1024px) 560px, 100vw"
        className="photo-treatment object-cover transition-transform duration-500 group-hover:scale-[1.03]"
      />
      <div className="relative mt-auto flex w-full flex-col gap-2.5 bg-linear-to-t from-care-bg via-care-bg/80 to-transparent p-6 pt-20 md:p-8 md:pt-24">
        <span className="w-fit rounded-full bg-care-accent-deep px-2.5 py-1 text-[11px] font-semibold tracking-[0.1em] text-white uppercase">
          Featured guide
        </span>
        <span className="font-serif text-2xl leading-snug text-care-ink md:text-[1.75rem]">{article.title}</span>
        <span className="text-sm text-care-ink-soft">
          {[article.reviewedBy ? "Therapist-reviewed" : null, readingLabel(article.body, article.readTime)]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </div>
    </Link>
  );
}

export function StartPointGrid({ counts }: { counts: Record<LearnStartPoint, number> }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {START_POINTS.map((point) => (
        <Link key={point.value} href={`/learn?start=${point.value}`} className={cardClass}>
          <span aria-hidden className="flex size-11 items-center justify-center rounded-xl bg-care-raised text-care-accent">
            <Icon icon={START_ICONS[point.value]} size="md" />
          </span>
          <span className="font-serif text-xl text-care-ink">{point.label}</span>
          <span className="text-sm leading-relaxed text-care-ink-soft">{point.blurb}</span>
          <span className="mt-auto flex items-center gap-1.5 pt-1 text-xs font-semibold tracking-[0.08em] text-care-accent uppercase">
            {counts[point.value] > 0 ? `${counts[point.value]} ${counts[point.value] === 1 ? "guide" : "guides"}` : "Browse"}
            <IconArrowRight size={13} stroke={2} aria-hidden className="transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      ))}
    </div>
  );
}

/**
 * Learning Paths are Phase 2: this band says what is coming without
 * pretending it works yet, and routes the parent to the closest thing today.
 */
export function PathsTeaser() {
  return (
    <div className="flex flex-col gap-6 rounded-3xl border border-care-line bg-care-raised p-6 md:flex-row md:items-center md:justify-between md:p-8">
      <div className="flex max-w-2xl flex-col gap-3">
        <span className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-care-accent uppercase">
          <IconRoute size={16} stroke={2} aria-hidden />
          Hayven Learning Paths · coming soon
        </span>
        <h2 className="font-serif text-2xl leading-tight text-care-ink md:text-3xl">
          Not a pile of articles. A path, one step at a time.
        </h2>
        <p className="text-[0.9375rem] leading-relaxed text-care-ink-soft">
          Tell us your child&apos;s age and what you&apos;re noticing, and we&apos;ll guide you through what&apos;s
          typical, what to watch for, and what you can do at home. We never diagnose.
        </p>
      </div>
      <Link
        href="/needs-assessment"
        className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full border border-care-line px-5 py-2.5 text-sm font-semibold text-care-ink transition-colors hover:bg-care-surface"
      >
        Until then, take the 2-minute quiz
        <IconArrowRight size={15} stroke={2} aria-hidden />
      </Link>
    </div>
  );
}

/** Published Learning Paths, each a card leading to its step list. */
export function PathsSection({ paths }: { paths: LearningPath[] }) {
  return (
    <div className="flex flex-col gap-6 rounded-3xl border border-care-line bg-care-raised p-6 md:p-8">
      <div className="flex max-w-2xl flex-col gap-3">
        <span className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-care-accent uppercase">
          <IconRoute size={16} stroke={2} aria-hidden />
          Hayven Learning Paths
        </span>
        <h2 id="paths-heading" className="font-serif text-2xl leading-tight text-care-ink md:text-3xl">
          Not a pile of articles. A path, one step at a time.
        </h2>
        <p className="text-[0.9375rem] leading-relaxed text-care-ink-soft">
          Pick the one that fits what you&apos;re noticing. Each path walks you through what&apos;s typical, what to
          watch for and what you can do at home. We never diagnose.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {paths.map((path) => {
          const stage = STAGES.find((s) => s.value === path.stage);
          return (
            <Link
              key={path.slug}
              href={`/learn/paths/${path.slug}`}
              className="group flex flex-col gap-2 rounded-2xl border border-care-line bg-care-surface p-5 transition-colors hover:border-care-accent/50"
            >
              <span className="text-xs text-care-ink-faint">
                {stage ? `For ${stage.range} · ` : ""}about {path.concern}
              </span>
              <span className="font-serif text-xl leading-snug text-care-ink group-hover:text-care-accent-bright">
                {path.title}
              </span>
              <span className="mt-auto flex items-center gap-2 pt-2 text-sm font-medium text-care-accent">
                <span className="rounded-full bg-care-sage/25 px-2.5 py-0.5 text-xs font-semibold text-care-sage-bright">
                  {path.steps.length} steps
                </span>
                about {path.minutes} min
                <IconArrowRight size={15} stroke={2} aria-hidden className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/** The doorway to the Myth Debugged series. */
export function MythPromo() {
  return (
    <Link
      href="/learn/myth-debugged"
      className={`group flex flex-col gap-5 rounded-3xl border border-care-line bg-care-surface p-6 transition-colors hover:border-care-amber/60 md:flex-row md:items-center md:justify-between md:p-8 ${mythFont.variable}`}
    >
      <span className="flex flex-col gap-2">
        <span className="font-[family-name:var(--font-myth)] text-4xl leading-none font-extrabold tracking-tight text-care-ink md:text-5xl">
          MYTH <span className="text-care-amber">DEBUGGED.</span>
        </span>
        <span className="max-w-xl text-[0.95rem] leading-relaxed text-care-ink-soft">
          &ldquo;Boys talk late.&rdquo; &ldquo;Spare the rod.&rdquo; Our series on the things we all grew up hearing,
          and what psychology actually says.
        </span>
      </span>
      <span className="flex items-center gap-2 font-semibold text-care-amber">
        Wait… is that true?
        <IconArrowRight size={18} stroke={2} aria-hidden className="transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  );
}

export function StageGrid({ counts }: { counts: Record<string, number> }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {STAGES.map((stage) => (
        <Link key={stage.value} href={`/learn?stage=${stage.value}`} className={cardClass}>
          <span className="font-serif text-[1.75rem] leading-none text-care-accent">{stage.range}</span>
          <span className="font-semibold text-care-ink">{stage.label}</span>
          <span className="text-sm leading-relaxed text-care-ink-soft">{stage.blurb}</span>
          {(counts[stage.value] ?? 0) > 0 && (
            <span className="mt-auto pt-1 text-xs text-care-ink-faint">
              {counts[stage.value]} {counts[stage.value] === 1 ? "guide" : "guides"}
            </span>
          )}
        </Link>
      ))}
    </div>
  );
}

/** One large story and up to four compact rows beside it. */
export function EssentialReading({ articles }: { articles: RealLearningArticle[] }) {
  const [lead, ...rest] = articles;
  if (!lead) return null;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Link href={`/learn/${lead.slug}`} className="group flex flex-col overflow-hidden rounded-[1.25rem] border border-care-line bg-care-surface">
        <div className="relative aspect-[16/10] overflow-hidden">
          {lead.imageUrl ? (
            <Image
              src={lead.imageUrl}
              alt=""
              fill
              sizes="(min-width: 1024px) 560px, 100vw"
              className="photo-treatment object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <GuideCover categoryName={lead.categoryName} className="bg-care-raised text-care-accent" large />
          )}
        </div>
        <div className="flex flex-col gap-2.5 p-6">
          {lead.categoryName && (
            <span className="text-xs font-semibold tracking-[0.1em] text-care-accent uppercase">{lead.categoryName}</span>
          )}
          <span className="font-serif text-2xl leading-snug text-care-ink group-hover:text-care-accent-bright">{lead.title}</span>
          <span className="text-[0.9375rem] leading-relaxed text-care-ink-soft">{lead.excerpt}</span>
          <span className="text-sm text-care-ink-faint">{readingLabel(lead.body, lead.readTime)}</span>
        </div>
      </Link>
      <div className="flex flex-col gap-4">
        {rest.slice(0, 4).map((a) => (
          <Link
            key={a.slug}
            href={`/learn/${a.slug}`}
            className="group flex min-h-[120px] overflow-hidden rounded-[1.25rem] border border-care-line bg-care-surface"
          >
            <div className="relative w-32 shrink-0 overflow-hidden sm:w-40">
              {a.imageUrl ? (
                <Image src={a.imageUrl} alt="" fill sizes="160px" className="photo-treatment object-cover" />
              ) : (
                <GuideCover categoryName={a.categoryName} className="bg-care-raised text-care-accent" />
              )}
            </div>
            <div className="flex min-w-0 flex-col justify-center gap-1.5 p-4">
              {a.categoryName && (
                <span className="text-[11px] font-semibold tracking-[0.1em] text-care-accent uppercase">{a.categoryName}</span>
              )}
              <span className="font-serif text-lg leading-snug text-care-ink group-hover:text-care-accent-bright">{a.title}</span>
              <span className="text-xs text-care-ink-faint">{readingLabel(a.body, a.readTime)}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function TopicTiles({
  topics,
  audience,
}: {
  topics: { name: string; count: number; imageUrl: string | null }[];
  audience: "parent" | "therapist";
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {topics.map((topic) => {
        const meta = LEARN_TOPIC_META[topic.name];
        const href =
          audience === "therapist"
            ? `/learn?audience=therapist&category=${encodeURIComponent(topic.name)}`
            : `/learn?category=${encodeURIComponent(topic.name)}`;
        return (
          <Link
            key={topic.name}
            href={href}
            className="flex items-center gap-4 rounded-2xl border border-care-line bg-care-surface p-3.5 transition-colors hover:bg-care-raised"
          >
            <span className="relative size-16 shrink-0 overflow-hidden rounded-xl">
              {topic.imageUrl ? (
                <Image src={topic.imageUrl} alt="" fill sizes="64px" className="photo-treatment object-cover" />
              ) : (
                <span aria-hidden className={`flex size-full items-center justify-center ${meta?.tileClass ?? "bg-care-raised text-care-accent"}`}>
                  {meta && <Icon icon={meta.icon} size="md" />}
                </span>
              )}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-semibold text-care-ink">{topic.name}</span>
              <span className="text-sm text-care-ink-faint">
                {topic.count} {topic.count === 1 ? "guide" : "guides"}
              </span>
            </span>
          </Link>
        );
      })}
    </div>
  );
}
