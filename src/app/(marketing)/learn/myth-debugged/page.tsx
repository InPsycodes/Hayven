import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { IconArrowRight, IconMessageCircle, IconSearch, IconUsers, IconWorld } from "@tabler/icons-react";

import { MYTH_ART } from "@/components/learn/myth/art";
import { EditionCard, FeaturedEdition, editionNumber } from "@/components/learn/myth/edition-card";
import { mythFont, mythHand } from "@/components/learn/myth/font";
import { MythWordmark } from "@/components/learn/myth/myth-edition";
import { MythLab, type LabQuestion } from "@/components/learn/myth/myth-lab";
import { SuggestMythForm } from "@/components/learn/myth/suggest-myth-form";
import { VerdictGuide } from "@/components/learn/myth/verdict-guide";
import { verdictLabel } from "@/components/learn/myth/verdict-stamp";
import { getMythEditions } from "@/lib/learning/queries";
import type { Verdict } from "@/lib/learning/taxonomy";
import { canonicalFor } from "@/lib/seo/metadata";
import { cn } from "@/lib/utils";

const TITLE = "Myth Debugged: parenting myths, psychology and child development";
const DESCRIPTION =
  "Familiar beliefs about children and parenting, checked against what psychology and child development research actually say. No shaming. No lectures.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: canonicalFor("/learn/myth-debugged"),
  openGraph: { title: TITLE, description: DESCRIPTION },
};

const EYEBROW = "text-xs font-semibold tracking-[0.18em] text-care-accent uppercase";
const SECTION_TITLE = "font-serif text-[1.9rem] leading-[1.1] font-semibold text-care-ink md:text-[2.6rem]";

export default async function MythDebuggedPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q: rawQuery } = await searchParams;
  const query = (rawQuery ?? "").trim().slice(0, 80);

  // Newest first on this page; the edition pages keep their own order.
  const editions = (await getMythEditions()).slice().sort((a, b) => (b.edition ?? 0) - (a.edition ?? 0));
  const needle = query.toLowerCase();
  const matches = needle
    ? editions.filter((e) =>
        [e.title, e.excerpt, e.categoryName ?? "", e.verdict ? verdictLabel(e.verdict) : ""]
          .join(" ")
          .toLowerCase()
          .includes(needle)
      )
    : editions;
  const [featured, ...rest] = editions;

  const labQuestions: LabQuestion[] = editions
    .slice()
    .reverse()
    .filter((e) => e.quiz)
    .map((e) => ({ slug: e.slug, edition: e.edition, question: e.quiz!.question, options: e.quiz!.options, why: e.quiz!.why }));

  const byVerdict: Partial<Record<Verdict, { slug: string; label: string }[]>> = {};
  for (const e of editions) {
    if (!e.verdict) continue;
    (byVerdict[e.verdict] ??= []).push({ slug: e.slug, label: `Edition ${editionNumber(e.edition)}` });
  }

  // Only claim professional review once every published edition names its reviewer.
  const allReviewed = editions.length > 0 && editions.every((e) => e.reviewedBy);

  return (
    <div className={cn("care-theme", mythFont.variable, mythHand.variable)}>
      {/* Series bar: in-page links and search (the Hayven header above stays sticky) */}
      <nav aria-label="Myth Debugged" className="border-b border-care-line">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-6 gap-y-2 px-5 py-2.5 md:px-8">
          <Link href="/learn/myth-debugged" className="order-1 flex min-h-11 items-center text-care-ink">
            <MythWordmark />
          </Link>
          {/* Below lg the links get their own row, one line that scrolls
              sideways if it must, rather than wrapping beside the wordmark. */}
          <ul className="order-3 flex w-full gap-x-4 overflow-x-auto sm:gap-x-5 text-[0.95rem] whitespace-nowrap [scrollbar-width:none] lg:order-2 lg:w-auto lg:flex-1 lg:overflow-visible">
            {[
              ["#editions", "Editions"],
              ["#lab", "Myth Lab"],
              ["#verdicts", "Verdicts"],
              ["#suggest", "Submit a myth"],
            ].map(([href, label]) => (
              <li key={href}>
                <a href={href} className="flex min-h-11 items-center text-care-ink-soft hover:text-care-ink">
                  {label}
                </a>
              </li>
            ))}
          </ul>
          <form role="search" method="get" action="/learn/myth-debugged#editions" className="order-2 w-full sm:ml-auto sm:w-64 lg:order-3 lg:ml-0">
            <label htmlFor="myth-search" className="sr-only">
              Search the editions
            </label>
            <span className="flex min-h-11 items-center gap-2 rounded-xl border border-care-line bg-care-surface px-3 focus-within:ring-2 focus-within:ring-care-accent">
              <IconSearch size={16} className="shrink-0 text-care-ink-faint" aria-hidden />
              <input
                id="myth-search"
                type="search"
                name="q"
                defaultValue={query}
                maxLength={80}
                placeholder="Search myths"
                className="w-full min-w-0 bg-transparent text-[0.95rem] text-care-ink outline-none placeholder:text-care-ink-faint"
              />
            </span>
          </form>
        </div>
      </nav>

      <div className="mx-auto flex max-w-[1240px] flex-col gap-20 px-5 pt-12 pb-20 md:gap-24 md:px-8 md:pt-16">
        {/* Hero */}
        <section className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[1.2fr_1fr]">
          <div className="flex flex-col gap-6">
            <span className={EYEBROW}>A Hayven original · Learning Center series</span>
            <h1>
              <MythWordmark size="lg" />
            </h1>
            <p className="font-serif text-[1.75rem] text-care-ink italic md:text-4xl">Wait… is that actually true?</p>
            <p className="max-w-[54ch] text-[1.0625rem] leading-relaxed text-care-ink-soft">
              From things we heard growing up to the things we tell ourselves as parents, we put familiar beliefs about
              children to the test. We look at what psychology and child development research actually say. No
              shaming. No lectures. Just better information.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="#editions"
                className="inline-flex min-h-12 items-center gap-2.5 rounded-xl bg-care-accent-deep px-6 font-semibold text-white transition-transform hover:bg-[#93501f] active:scale-[0.97]"
              >
                Explore the editions <IconArrowRight size={18} aria-hidden />
              </a>
              {labQuestions.length > 0 && (
                <a
                  href="#lab"
                  className="inline-flex min-h-12 items-center rounded-xl border-[1.5px] border-care-ink/35 px-6 font-semibold text-care-ink transition-transform hover:border-care-ink active:scale-[0.97]"
                >
                  Take the Myth Check
                </a>
              )}
            </div>
          </div>

          <div aria-hidden className="relative">
            {MYTH_ART.hero ? (
              <div className="relative pt-8 pb-[4.5rem]">
                <div className="relative aspect-[4/3.4] overflow-hidden rounded-[1.75rem] bg-care-raised">
                  <Image src={MYTH_ART.hero.src} alt="" fill priority sizes="(min-width: 1024px) 520px, 100vw" className="object-cover object-[88%_50%]" />
                </div>
                <span className="absolute top-0 right-[4%] max-w-[14rem] rotate-2 rounded-3xl rounded-bl-md bg-care-ink px-5 py-4 font-[family-name:var(--font-myth)] text-xl leading-tight font-extrabold text-care-bg">
                  &ldquo;Don&apos;t worry. Boys are always slower to talk.&rdquo;
                </span>
                <span className="absolute bottom-0 left-2 font-[family-name:var(--font-myth-hand)] text-4xl text-care-amber -rotate-6">
                  Hmm… are we sure?
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-start gap-4">
                <span className="max-w-sm rounded-[1.6rem] rounded-bl-md bg-care-ink px-6 py-5 font-[family-name:var(--font-myth)] text-2xl leading-tight font-bold text-care-bg">
                  &ldquo;Don&apos;t worry. Boys are always slower to talk.&rdquo;
                </span>
                <span className="max-w-xs self-end rounded-[1.6rem] rounded-br-md border border-care-line bg-care-raised px-5 py-4 text-lg text-care-ink">
                  &ldquo;He will talk when he is ready.&rdquo;
                </span>
                <span className="max-w-xs rounded-[1.6rem] rounded-bl-md border border-care-line bg-care-raised px-5 py-4 text-lg text-care-ink">
                  &ldquo;Spare the rod, spoil the child.&rdquo;
                </span>
                <span className="-rotate-6 self-end font-[family-name:var(--font-myth-hand)] text-5xl text-care-amber">
                  Hmm… are we sure?
                </span>
              </div>
            )}
          </div>
        </section>

        {/* Editorial introduction */}
        <section
          aria-labelledby="intro-heading"
          className="grid grid-cols-1 items-center gap-8 border-y border-care-line py-10 lg:grid-cols-[1fr_2fr_1fr]"
        >
          <h2 id="intro-heading" className="font-serif text-[1.75rem] leading-tight font-medium text-balance text-care-ink italic md:text-3xl">
            We&apos;ve all heard them. But have we questioned them?
          </h2>
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            {[
              [IconMessageCircle, "The things our parents told us."],
              [IconUsers, "The things our aunties swear by."],
              [IconWorld, "The things the internet keeps repeating."],
            ].map(([Icon, text]) => {
              const I = Icon as typeof IconWorld;
              return (
                <li key={text as string} className="flex flex-col gap-2 text-care-ink">
                  <I size={28} stroke={1.75} className="text-care-amber" aria-hidden />
                  {text as string}
                </li>
              );
            })}
          </ul>
          <p className="font-[family-name:var(--font-myth-hand)] text-[1.7rem] leading-tight text-care-amber">
            Some are true. Some are misleading. Some need a little more explaining.
          </p>
        </section>

        {/* Editions */}
        <section id="editions" aria-labelledby="editions-heading" className="flex scroll-mt-28 flex-col gap-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1.5">
              <span className={EYEBROW}>The editions</span>
              <h2 id="editions-heading" className={SECTION_TITLE}>
                The myths we&apos;re unpacking
              </h2>
            </div>
            {editions.length > 0 && (
              <p className="text-[0.95rem] text-care-ink-soft">
                {query ? (
                  <>
                    {matches.length} of {editions.length} editions match &ldquo;{query}&rdquo; ·{" "}
                    <Link href="/learn/myth-debugged#editions" className="text-care-accent hover:text-care-ink">
                      Show all
                    </Link>
                  </>
                ) : (
                  `${editions.length} edition${editions.length === 1 ? "" : "s"} so far`
                )}
              </p>
            )}
          </div>

          {editions.length === 0 ? (
            <p className="rounded-3xl border border-dashed border-care-line p-8 text-center text-care-ink-soft">
              The first editions are on their way. Suggest a myth below while you wait.
            </p>
          ) : query ? (
            matches.length === 0 ? (
              <p className="rounded-2xl bg-care-surface p-6 text-care-ink-soft">
                No edition covers that yet.{" "}
                <a href="#suggest" className="font-semibold text-care-accent hover:text-care-ink">
                  Suggest it as a myth
                </a>{" "}
                and it may be our next one.
              </p>
            ) : (
              <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {matches.map((e) => (
                  <li key={e.slug}>
                    <EditionCard edition={e} />
                  </li>
                ))}
              </ul>
            )
          ) : (
            <>
              <FeaturedEdition edition={featured} />
              {rest.length > 0 && (
                <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {rest.map((e) => (
                    <li key={e.slug}>
                      <EditionCard edition={e} />
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>

        {/* Myth Lab */}
        {labQuestions.length > 0 && (
          <section
            id="lab"
            aria-labelledby="lab-heading"
            className="grid scroll-mt-28 grid-cols-1 gap-8 rounded-[1.25rem] border border-care-line bg-care-surface p-7 md:p-10 lg:grid-cols-[1fr_2fr]"
          >
            <div className="flex flex-col gap-2.5">
              <span className={EYEBROW}>The Myth Lab</span>
              <h2 id="lab-heading" className="font-serif text-[1.75rem] leading-tight font-semibold text-care-ink md:text-[2.3rem]">
                Okay, let&apos;s test what you know.
              </h2>
              <p className="text-care-ink-soft">One quick question from each edition. No scores, no judgement.</p>
            </div>
            <MythLab questions={labQuestions} />
          </section>
        )}

        {/* Verdict guide */}
        <section id="verdicts" aria-labelledby="verdicts-heading" className="flex scroll-mt-28 flex-col gap-6">
          <div className="flex max-w-[60ch] flex-col gap-1.5">
            <span className={EYEBROW}>How we give our verdict</span>
            <h2 id="verdicts-heading" className={SECTION_TITLE}>
              Five verdicts. Never a sixth.
            </h2>
            <p className="text-care-ink-soft">
              Psychology is rarely just true or false, so every edition ends with one of these. Choose one to see which
              editions got it.
            </p>
          </div>
          <VerdictGuide byVerdict={byVerdict} />
        </section>

        {/* Submit a myth */}
        <section
          id="suggest"
          aria-labelledby="suggest-heading"
          className="flex scroll-mt-28 flex-col gap-8 rounded-[1.75rem] bg-care-accent-deep p-7 text-white md:flex-row md:p-10"
        >
          <div className="flex flex-1 flex-col gap-3">
            <h2 id="suggest-heading" className="font-[family-name:var(--font-myth)] text-3xl leading-tight font-extrabold">
              Heard something you&apos;re not sure about?
            </h2>
            <p className="leading-relaxed text-white/90">
              Something from your mum, your in-laws, your church group or the internet. Tell us the myth, and it might
              be our next edition.
            </p>
          </div>
          <div className="flex-1">
            <SuggestMythForm />
          </div>
        </section>

        {/* Editorial promise */}
        <section
          aria-labelledby="promise-heading"
          className={cn(
            "grid grid-cols-1 overflow-hidden rounded-[1.25rem] border border-care-line bg-care-surface",
            MYTH_ART.closing && "md:grid-cols-[1fr_2fr]"
          )}
        >
          {MYTH_ART.closing && (
            <div className="relative min-h-56 bg-care-raised">
              <Image src={MYTH_ART.closing.src} alt={MYTH_ART.closing.alt} fill sizes="(min-width: 768px) 400px, 100vw" className="object-cover" />
            </div>
          )}
          <div className="flex flex-col justify-center gap-4 p-8 md:p-10">
            <h2 id="promise-heading" className="font-serif text-[1.6rem] leading-snug font-medium text-balance text-care-ink italic md:text-[2.1rem]">
              Parenting comes with enough questions.{" "}
              <span className="text-care-amber">Let&apos;s make finding good answers easier.</span>
            </h2>
            <p className="text-[0.95rem] text-care-ink-soft">
              {allReviewed
                ? "Every edition lists its sources and names the professional who checked it."
                : "Every edition lists its sources, so you can check them for yourself."}
            </p>
            <Link
              href="/learn"
              className="inline-flex min-h-12 w-fit items-center gap-2.5 rounded-xl border-[1.5px] border-care-ink/35 px-6 font-semibold text-care-ink transition-transform hover:border-care-ink active:scale-[0.97]"
            >
              More in the Learning Center <IconArrowRight size={18} aria-hidden />
            </Link>
          </div>
        </section>

        <p className="border-t border-care-line pt-6 text-sm leading-relaxed text-care-ink-faint">
          Myth Debugged is general information, not a diagnosis or medical advice. If you&apos;re worried about your
          child, the next step is a conversation with a qualified professional.
        </p>
      </div>
    </div>
  );
}
