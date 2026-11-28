import Link from "next/link";

import { GuideCover } from "@/components/learn/guide-card";
import { LEARN_TOPIC_META } from "@/content/marketing/learn-topics";
import type { RealCourse } from "@/lib/courses/queries";

/**
 * Module card for the therapist Learn grid: a topic cover band (courses
 * carry no image), the title, and a progress bar with its state.
 */
export function CourseCard({ course }: { course: RealCourse }) {
  const meta = course.categoryName ? LEARN_TOPIC_META[course.categoryName] : undefined;
  const pct =
    course.lessonCount > 0 ? Math.round((course.completedCount / course.lessonCount) * 100) : 0;
  const state =
    course.completedCount === 0
      ? { label: "Not started", text: "text-ink-soft", bar: "bg-terracotta" }
      : course.completedCount >= course.lessonCount
        ? { label: "Completed", text: "text-success-text", bar: "bg-success" }
        : { label: "In progress", text: "text-terracotta", bar: "bg-terracotta" };
  const current = state.label === "In progress";

  return (
    <Link
      href={`/therapist/learn/${course.slug}`}
      className={`group flex flex-col overflow-hidden rounded-2xl bg-canvas-white ring-1 transition-all hover:-translate-y-0.5 ${
        current ? "ring-terracotta/60" : "ring-charcoal/10 hover:ring-charcoal/20"
      }`}
    >
      <div className="h-28 shrink-0">
        <GuideCover categoryName={course.categoryName} className={meta?.tileClass ?? "bg-paper text-ink-soft"} />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <span className={`text-xs font-semibold ${state.text}`}>{state.label}</span>
        <h3 className="font-serif text-lg leading-snug text-charcoal group-hover:text-terracotta">{course.title}</h3>
        <p className="line-clamp-2 text-sm leading-relaxed text-ink-soft">{course.description}</p>
        <div className="mt-auto flex items-center gap-3 pt-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-paper">
            <div className={`h-full rounded-full ${state.bar} transition-[width]`} style={{ width: `${pct}%` }} />
          </div>
          <span className="shrink-0 text-xs text-ink-soft tabular-nums">
            {course.completedCount} of {course.lessonCount}
            {course.estMinutes > 0 ? ` · ~${course.estMinutes} min` : ""}
          </span>
        </div>
      </div>
    </Link>
  );
}
