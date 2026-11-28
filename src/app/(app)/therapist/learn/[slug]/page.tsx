import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { IconArrowLeft, IconArrowRight, IconCircleCheck } from "@tabler/icons-react";

import { DashboardHeader } from "@/components/shared/dashboard-header";
import { ProgressRing } from "@/components/shared/progress-ring";
import { ContentBlocks } from "@/components/learn/content-blocks";
import { LessonCompleteBar } from "@/components/learn/lesson-complete-bar";
import { cn } from "@/lib/utils";
import { getSession } from "@/lib/auth/session";
import { getCourseForTherapist, getNextPublishedCourse } from "@/lib/courses/queries";

export default async function TherapistCoursePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lesson?: string }>;
}) {
  const session = await getSession();
  if (!session || session.role !== "therapist") redirect("/login");

  const { slug } = await params;
  const { lesson: lessonParam } = await searchParams;
  const result = await getCourseForTherapist(slug, session.userId);
  if (!result) notFound();

  const { course, lessons, completedLessonIds } = result;
  const completed = new Set(completedLessonIds);
  const next = await getNextPublishedCourse(slug);
  const done = course.lessonCount > 0 && course.completedCount >= course.lessonCount;

  // ?lesson=<1-based> from "Resume" and the lesson list; otherwise the first
  // lesson not yet done (or the first lesson once the module is complete).
  const requested = Number(lessonParam) - 1;
  const firstOpen = lessons.findIndex((l) => !completed.has(l.id));
  const index =
    Number.isInteger(requested) && requested >= 0 && requested < lessons.length
      ? requested
      : firstOpen === -1
        ? 0
        : firstOpen;
  const lesson = lessons[index];
  const lessonHref = (i: number) => `/therapist/learn/${slug}?lesson=${i + 1}`;

  return (
    <div>
      <DashboardHeader
        session={session}
        greeting={course.title}
        subtext={`${course.completedCount} of ${course.lessonCount} lessons complete`}
      />

      <div className="flex flex-col gap-6 px-5 py-6 md:px-10 md:py-8">
        <Link
          href="/therapist/learn"
          className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-charcoal"
        >
          <IconArrowLeft size={16} aria-hidden />
          All modules
        </Link>

        {lessons.length === 0 ? (
          <p className="rounded-2xl bg-canvas-white p-6 text-sm text-muted-foreground ring-1 ring-charcoal/10">
            This module doesn&apos;t have any lessons yet.
          </p>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[260px_1fr] lg:items-start">
            {/* Lesson list */}
            <nav aria-label="Lessons in this module" className="flex flex-col gap-4 lg:sticky lg:top-6">
              <div className="flex items-center gap-3 rounded-2xl bg-canvas-white p-4 ring-1 ring-charcoal/10">
                <ProgressRing value={course.lessonCount ? course.completedCount / course.lessonCount : 0} size={48} />
                <p className="text-sm text-ink-soft">
                  {done ? "Module complete" : `${course.lessonCount - course.completedCount} left`}
                  {course.estMinutes > 0 ? ` · ~${course.estMinutes} min` : ""}
                </p>
              </div>
              <ol className="flex flex-col gap-0.5">
                {lessons.map((l, i) => {
                  const isDone = completed.has(l.id);
                  const isCurrent = i === index;
                  return (
                    <li key={l.id}>
                      <Link
                        href={lessonHref(i)}
                        aria-current={isCurrent ? "step" : undefined}
                        className={cn(
                          "flex items-start gap-2.5 rounded-lg px-3 py-2.5 text-sm transition-colors",
                          isCurrent ? "bg-paper font-medium text-charcoal" : "text-ink-soft hover:bg-paper/60 hover:text-charcoal"
                        )}
                      >
                        {isDone ? (
                          <IconCircleCheck size={17} stroke={2} className="mt-0.5 shrink-0 text-success-text" aria-label="Done" />
                        ) : (
                          <span className="mt-0.5 w-[17px] shrink-0 text-center text-xs text-ink-soft tabular-nums">{i + 1}</span>
                        )}
                        <span>{l.title}</span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </nav>

            {/* The lesson */}
            <article className="min-w-0 max-w-[720px]">
              <p className="text-xs text-ink-soft">
                Lesson {index + 1} of {lessons.length}
                {lesson.estMinutes > 0 ? ` · about ${lesson.estMinutes} min` : ""}
              </p>
              <h2 className="mt-2 mb-6 font-serif text-3xl leading-tight text-charcoal md:text-[2.1rem]">{lesson.title}</h2>
              <ContentBlocks blocks={lesson.body} />
              <LessonCompleteBar
                key={lesson.id}
                lessonId={lesson.id}
                initialComplete={completed.has(lesson.id)}
                prev={index > 0 ? { href: lessonHref(index - 1), title: lessons[index - 1].title } : null}
                nextHref={index + 1 < lessons.length ? lessonHref(index + 1) : `/therapist/learn/${slug}`}
              />

              {done && (
                <div className="mt-6 rounded-xl border border-border bg-canvas-white/60 p-4 text-sm text-ink-soft">
                  {next ? (
                    <Link href={`/therapist/learn/${next.slug}`} className="group flex items-center justify-between gap-3">
                      <span>
                        Module complete. Next up: <span className="font-medium text-charcoal">{next.title}</span>
                      </span>
                      <IconArrowRight size={15} stroke={2} aria-hidden className="shrink-0 text-terracotta transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  ) : (
                    <p>Module complete. That&apos;s the end of the curriculum for now.</p>
                  )}
                </div>
              )}
            </article>
          </div>
        )}
      </div>
    </div>
  );
}
