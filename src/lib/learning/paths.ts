import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseStoredBody } from "./blocks";
import { estimateMinutes, readingLabel } from "./reading";
import { isStage, type LearnStage } from "./taxonomy";

/**
 * Learning Paths (0118): an ordered series of existing parent articles for
 * one situation. Steps are articles, so a path is only as visible as its
 * published articles: a step whose article is a draft simply drops out.
 */

export interface PathStep {
  id: string;
  articleId: string;
  slug: string;
  title: string;
  excerpt: string;
  imageUrl: string | null;
  readLabel: string;
  minutes: number;
  note: string | null;
}

export interface LearningPath {
  id: string;
  slug: string;
  title: string;
  summary: string;
  stage: LearnStage | null;
  concern: string;
  status: "draft" | "published";
  steps: PathStep[];
  /** Rounded to 5 minutes. */
  minutes: number;
}

type PathRow = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  stage: string | null;
  concern: string;
  status: string;
  learning_path_steps: { id: string; article_id: string; sort_order: number; note: string | null }[] | null;
};

const PATH_COLUMNS = "id, slug, title, summary, stage, concern, status, learning_path_steps(id, article_id, sort_order, note)";

type Client = Awaited<ReturnType<typeof createClient>> | ReturnType<typeof createAdminClient>;

/** Joins each path's steps to their articles. The client decides which articles are visible. */
async function hydrate(client: Client, rows: PathRow[]): Promise<LearningPath[]> {
  const articleIds = [...new Set(rows.flatMap((r) => (r.learning_path_steps ?? []).map((s) => s.article_id)))];
  const { data: articles } = articleIds.length
    ? await client
        .from("learning_articles")
        .select("id, slug, title, excerpt, image_url, body, read_time")
        .in("id", articleIds)
    : { data: [] };
  const byId = new Map((articles ?? []).map((a) => [a.id, a]));

  return rows.map((r) => {
    const steps = [...(r.learning_path_steps ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .flatMap((s): PathStep[] => {
        const a = byId.get(s.article_id);
        if (!a) return [];
        const body = parseStoredBody(a.body);
        return [
          {
            id: s.id,
            articleId: a.id,
            slug: a.slug,
            title: a.title,
            excerpt: a.excerpt,
            imageUrl: a.image_url,
            readLabel: readingLabel(body, a.read_time),
            minutes: estimateMinutes(body),
            note: s.note,
          },
        ];
      });
    const total = steps.reduce((sum, s) => sum + s.minutes, 0);
    return {
      id: r.id,
      slug: r.slug,
      title: r.title,
      summary: r.summary,
      stage: isStage(r.stage) ? r.stage : null,
      concern: r.concern,
      status: r.status === "published" ? "published" : "draft",
      steps,
      minutes: Math.max(5, Math.round(total / 5) * 5),
    };
  });
}

/** Published paths with at least one visible step. Empty before migration 0118 is applied. */
export async function getPublishedPaths(): Promise<LearningPath[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("learning_paths")
    .select(PATH_COLUMNS)
    .eq("status", "published")
    .order("published_at", { ascending: true })
    .returns<PathRow[]>();
  if (error || !data) return [];
  return (await hydrate(supabase, data)).filter((p) => p.steps.length > 0);
}

export async function getPublishedPathBySlug(slug: string): Promise<LearningPath | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("learning_paths")
    .select(PATH_COLUMNS)
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle<PathRow>();
  if (error || !data) return null;
  const [path] = await hydrate(supabase, [data]);
  return path.steps.length > 0 ? path : null;
}

/** Which of these steps the signed-in user has completed (RLS: only their own rows). */
export async function getCompletedStepIds(userId: string, stepIds: string[]): Promise<Set<string>> {
  if (stepIds.length === 0) return new Set();
  const supabase = await createClient();
  const { data } = await supabase
    .from("learning_path_progress")
    .select("step_id")
    .eq("user_id", userId)
    .in("step_id", stepIds);
  return new Set((data ?? []).map((r) => r.step_id));
}

export async function getAllPathsForAdmin(): Promise<LearningPath[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("learning_paths")
    .select(PATH_COLUMNS)
    .order("updated_at", { ascending: false })
    .returns<PathRow[]>();
  if (error || !data) return [];
  return hydrate(admin, data);
}

export async function getPathForAdmin(id: string): Promise<LearningPath | null> {
  const admin = createAdminClient();
  const { data, error } = await admin.from("learning_paths").select(PATH_COLUMNS).eq("id", id).maybeSingle<PathRow>();
  if (error || !data) return null;
  const [path] = await hydrate(admin, [data]);
  return path;
}
