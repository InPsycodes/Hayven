import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { IconArrowRight, IconCircleCheck } from "@tabler/icons-react";

import { ProgressRing } from "@/components/shared/progress-ring";
import { getSession } from "@/lib/auth/session";
import { getCompletedStepIds, getPublishedPathBySlug } from "@/lib/learning/paths";
import { STAGES } from "@/lib/learning/taxonomy";
import { canonicalFor } from "@/lib/seo/metadata";
import { cn } from "@/lib/utils";

interface PathPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PathPageProps): Promise<Metadata> {
  const { slug } = await params;
  const path = await getPublishedPathBySlug(slug);
  if (!path) return {};
  return {
    title: `${path.title}: a Hayven Learning Path`,
    description: path.summary,
    alternates: canonicalFor(`/learn/paths/${slug}`),
  };
}

export default async function LearningPathPage({ params }: PathPageProps) {
  const { slug } = await params;
  const path = await getPublishedPathBySlug(slug);
  if (!path) notFound();

  const session = await getSession();
  const done = session ? await getCompletedStepIds(session.userId, path.steps.map((s) => s.id)) : new Set<string>();
  const doneCount = path.steps.filter((s) => done.has(s.id)).length;
  const nextIndex = path.steps.findIndex((s) => !done.has(s.id));
  const stage = STAGES.find((s) => s.value === path.stage);
  const stepHref = (articleSlug: string) => `/learn/${articleSlug}?path=${path.slug}`;

  return (
    <div className="care-theme">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-10 px-6 pt-10 pb-16 md:px-10 lg:px-12 lg:pt-14">
        <header className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex max-w-2xl flex-col gap-4">
            <nav aria-label="Breadcrumb" className="text-sm text-care-ink-faint">
              <Link href="/learn" className="text-care-accent hover:text-care-ink">
                Learning Center
              </Link>
              <span aria-hidden> / </span>
              <span>Learning Paths</span>
            </nav>
            <span className="text-xs font-semibold tracking-[0.16em] text-care-accent uppercase">
              Learning Path{stage ? ` · ${stage.range}` : ""}
            </span>
            <h1 className="font-serif text-[2rem] leading-tight text-care-ink md:text-[2.75rem]">{path.title}</h1>
            <p className="text-lg leading-relaxed text-care-ink-soft">{path.summary}</p>
            <p className="text-sm text-care-ink-faint">
              {path.steps.length} steps · about {path.minutes} min · go at your own pace
            </p>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-care-line bg-care-surface p-5 lg:w-[300px]">
            <ProgressRing value={path.steps.length ? doneCount / path.steps.length : 0} size={64} />
            <div className="flex flex-col gap-1">
              <span className="font-serif text-lg text-care-ink">
                {doneCount} of {path.steps.length} done
              </span>
              {session ? (
                <span className="text-sm text-care-ink-soft">Saved to your account</span>
              ) : (
                <span className="text-sm text-care-ink-soft">
                  <Link
                    href={`/login?next=${encodeURIComponent(`/learn/paths/${path.slug}`)}`}
                    className="text-care-accent underline underline-offset-2"
                  >
                    Log in
                  </Link>{" "}
                  or{" "}
                  <Link href="/signup?role=parent" className="text-care-accent underline underline-offset-2">
                    sign up free
                  </Link>{" "}
                  to save your progress
                </span>
              )}
            </div>
          </div>
        </header>

        <div className="grid gap-8 lg:grid-cols-[1fr_320px] lg:items-start">
          <ol className="flex flex-col gap-3" aria-label="Steps">
            {path.steps.map((step, i) => {
              const isDone = done.has(step.id);
              const isNext = i === nextIndex;
              return (
                <li key={step.id}>
                  <Link
                    href={stepHref(step.slug)}
                    className={cn(
                      "group flex flex-wrap items-center gap-4 rounded-2xl border p-5 transition-colors",
                      isNext
                        ? "border-care-accent/60 bg-care-raised"
                        : "border-care-line bg-care-surface hover:bg-care-raised"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                        isDone
                          ? "bg-care-sage/25 text-care-sage-bright"
                          : isNext
                            ? "bg-care-accent-deep text-white"
                            : "border border-care-line text-care-ink-soft"
                      )}
                    >
                      {isDone ? <IconCircleCheck size={18} stroke={2.2} aria-label="Done" /> : i + 1}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span
                        className={cn(
                          "text-xs font-semibold tracking-[0.08em] uppercase",
                          isDone ? "text-care-sage-bright" : isNext ? "text-care-accent" : "text-care-ink-faint"
                        )}
                      >
                        Step {i + 1}
                        {isDone ? " · Done" : isNext ? " · Up next" : ""}
                      </span>
                      <span className="font-serif text-xl leading-snug text-care-ink">{step.title}</span>
                      <span className="text-sm leading-relaxed text-care-ink-soft">{step.note ?? step.excerpt}</span>
                      <span className="text-xs text-care-ink-faint">{step.readLabel}</span>
                    </span>
                    <IconArrowRight
                      size={18}
                      stroke={2}
                      aria-hidden
                      className="shrink-0 text-care-ink-faint transition-transform group-hover:translate-x-0.5"
                    />
                  </Link>
                </li>
              );
            })}
          </ol>

          <aside className="flex flex-col gap-4">
            {nextIndex !== -1 && (
              <Link
                href={stepHref(path.steps[nextIndex].slug)}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-care-accent-deep px-5 py-3 text-sm font-semibold text-white"
              >
                {doneCount === 0 ? "Start the path" : "Continue the path"}
                <IconArrowRight size={16} stroke={2} aria-hidden />
              </Link>
            )}
            <div className="flex flex-col gap-3 rounded-2xl bg-care-accent-deep p-6 text-white">
              <span className="font-serif text-xl leading-snug">Want someone to look with you?</span>
              <span className="text-sm leading-relaxed text-white/90">
                Verified therapists can see your child at home, in clinic or online.
              </span>
              <Link
                href="/search"
                className="w-fit rounded-full bg-care-bg px-5 py-2.5 text-sm font-semibold text-care-ink"
              >
                Find a therapist
              </Link>
            </div>
            <div className="rounded-2xl border border-dashed border-care-line p-5 text-sm leading-relaxed text-care-ink-soft">
              <p className="font-semibold text-care-ink">You don&apos;t have to finish first</p>
              <p className="mt-1">
                If something worries you, talk to a professional now, whatever step you&apos;re on.
              </p>
            </div>
          </aside>
        </div>

        <p className="border-t border-care-line pt-6 text-xs leading-relaxed text-care-ink-faint">
          Learning Paths are general information, not a diagnosis or medical advice. Every child develops differently.
          If you&apos;re worried, the next step is a conversation with a qualified therapist.
        </p>
      </div>
    </div>
  );
}
