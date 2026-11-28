import type { Metadata } from "next";
import Link from "next/link";

import { mythFont } from "@/components/learn/myth/font";
import { MythWordmark, editionLabel } from "@/components/learn/myth/myth-edition";
import { SuggestMythForm } from "@/components/learn/myth/suggest-myth-form";
import { VerdictStamp } from "@/components/learn/myth/verdict-stamp";
import { getMythEditions } from "@/lib/learning/queries";
import { readingLabel } from "@/lib/learning/reading";
import { VERDICTS } from "@/lib/learning/taxonomy";
import { canonicalFor } from "@/lib/seo/metadata";
import { cn } from "@/lib/utils";

const TITLE = "Myth Debugged: what psychology really says about the things we heard growing up";
const DESCRIPTION =
  "A Hayven series that checks familiar beliefs about children, parenting and development against the evidence. Playful, respectful, and reviewed by professionals.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: canonicalFor("/learn/myth-debugged"),
  openGraph: { title: TITLE, description: DESCRIPTION },
};

export default async function MythDebuggedPage() {
  const editions = await getMythEditions();

  return (
    <div className={cn("care-theme", mythFont.variable)}>
      <div className="mx-auto flex max-w-[1200px] flex-col gap-16 px-5 pt-12 pb-20 md:px-8 md:pt-16">
        <section className="flex flex-col gap-10 lg:flex-row lg:items-center">
          <div className="flex flex-1 flex-col gap-6">
            <span className="text-xs font-semibold tracking-[0.18em] text-care-accent uppercase">
              A Hayven original · Learning Center series
            </span>
            <h1>
              <MythWordmark size="lg" />
            </h1>
            <p className="font-serif text-2xl text-care-ink italic md:text-3xl">Wait… is that actually true?</p>
            <p className="max-w-xl text-[1.0625rem] leading-relaxed text-care-ink-soft">
              We take the things we all grew up hearing about children, from aunties, grandparents, the internet and
              sometimes ourselves, and check them against what psychology actually says. No shaming. No lectures. Just
              better information.
            </p>
          </div>
          <div aria-hidden className="flex flex-1 flex-col items-start gap-4">
            <span className="max-w-sm rounded-[1.6rem] rounded-bl-md bg-care-ink px-6 py-5 font-[family-name:var(--font-myth)] text-2xl leading-tight font-bold text-care-bg">
              &ldquo;Don&apos;t worry. Boys are always slower to talk.&rdquo;
            </span>
            <span className="max-w-xs self-end rounded-[1.6rem] rounded-br-md border border-care-line bg-care-raised px-5 py-4 text-lg text-care-ink">
              &ldquo;He will talk when he is ready.&rdquo;
            </span>
            <span className="-rotate-6 font-[family-name:var(--font-myth)] text-5xl font-extrabold text-care-amber">Hmm…</span>
          </div>
        </section>

        <section aria-labelledby="verdicts-heading">
          <h2 id="verdicts-heading" className="font-[family-name:var(--font-myth)] text-2xl font-bold text-care-ink">
            How we give our verdict
          </h2>
          <p className="mt-1.5 mb-5 text-care-ink-soft">
            Psychology is rarely just true or false, so every edition ends with one of five verdicts.
          </p>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {VERDICTS.map((v) => (
              <li key={v.value} className="flex flex-col gap-2.5 rounded-2xl border border-care-line bg-care-surface p-4">
                <VerdictStamp verdict={v.value} size="sm" tilt={false} />
                <span className="text-sm leading-relaxed text-care-ink-soft">{v.meaning}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="editions-heading">
          <h2 id="editions-heading" className="mb-6 font-[family-name:var(--font-myth)] text-3xl font-bold text-care-ink">
            The editions
          </h2>
          {editions.length === 0 ? (
            <p className="rounded-3xl border border-dashed border-care-line p-8 text-center text-care-ink-soft">
              The first editions are being checked by our clinical team. Suggest a myth below while you wait.
            </p>
          ) : (
            <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {editions.map((e) => (
                <li key={e.slug}>
                  <Link
                    href={`/learn/${e.slug}`}
                    className="group flex h-full flex-col gap-5 rounded-3xl border border-care-line bg-care-surface p-6 transition-colors hover:border-care-amber/60"
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span className="font-[family-name:var(--font-myth)] text-4xl font-extrabold text-care-raised">
                        {e.edition ? String(e.edition).padStart(2, "0") : "·"}
                      </span>
                      <span className="text-xs text-care-ink-faint">
                        {[e.categoryName, readingLabel(e.body, e.readTime)].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <span className="rounded-[1.4rem] rounded-bl-md bg-care-ink px-5 py-4 font-[family-name:var(--font-myth)] text-xl leading-snug font-bold text-care-bg">
                      {e.title}
                    </span>
                    {e.verdict ? (
                      <VerdictStamp verdict={e.verdict} />
                    ) : (
                      <span className="text-sm text-care-ink-faint">{editionLabel(e.edition)}</span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="suggest-heading"
          className="flex flex-col gap-8 rounded-[1.75rem] bg-care-accent-deep p-7 text-white md:flex-row md:p-9"
        >
          <div className="flex flex-1 flex-col gap-3">
            <h2 id="suggest-heading" className="font-[family-name:var(--font-myth)] text-3xl leading-tight font-extrabold">
              What have you always heard about children?
            </h2>
            <p className="leading-relaxed text-white/90">
              Something from your mum, your in-laws, your church group or the internet that you&apos;ve never been sure
              about. Tell us, and it might be our next edition.
            </p>
          </div>
          <div className="flex-1">
            <SuggestMythForm />
          </div>
        </section>

        <p className="border-t border-care-line pt-6 text-sm leading-relaxed text-care-ink-faint">
          Every Myth Debugged edition is checked by a qualified professional before it is published, and lists its
          sources. Playful never means careless.
        </p>
      </div>
    </div>
  );
}
