import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseStoredBody, type Block } from "./blocks";
import {
  isFormat,
  isStage,
  isStartPoint,
  isVerdict,
  type LearnFormat,
  type LearnStage,
  type LearnStartPoint,
  type Verdict,
} from "./taxonomy";

export type LearningAudience = "parent" | "therapist";

export interface RealLearningCategory {
  id: string;
  name: string;
  audience: LearningAudience;
  sortOrder: number;
}

export interface RealLearningArticle {
  id: string;
  slug: string;
  audience: LearningAudience;
  categoryId: string | null;
  categoryName: string | null;
  title: string;
  excerpt: string;
  body: Block[];
  readTime: string | null;
  reviewedBy: string | null;
  imageUrl: string | null;
  featured: boolean;
  status: "draft" | "published";
  publishedAt: string | null;
  startPoint: LearnStartPoint | null;
  /** Empty means written for any age. */
  stages: LearnStage[];
  reviewerCredentials: string | null;
  reviewedOn: string | null;
  nextReviewOn: string | null;
  sources: string[];
  /** Editorial format label (0116); null when unassigned. */
  format: LearnFormat | null;
  /** Myth Debugged fields (0119); null on ordinary articles. */
  verdict: Verdict | null;
  verdictNote: string | null;
  quiz: MythQuiz | null;
  edition: number | null;
}

/** The "Myth or Fact?" question: stored in the shape of a body check block. */
export type MythQuiz = Extract<Block, { type: "check" }>;

const LEGACY_COLUMNS =
  "id, slug, audience, category_id, title, excerpt, body, read_time, reviewed_by, image_url, featured, status, published_at, learning_categories(name)";
const V0115_COLUMNS = `${LEGACY_COLUMNS}, start_point, stages, reviewer_credentials, reviewed_on, next_review_on, sources`;
const V0116_COLUMNS = `${V0115_COLUMNS}, format`;
/** Newest first: each step back drops the columns of one unapplied migration. */
const COLUMN_SETS = [
  `${V0116_COLUMNS}, verdict, verdict_note, quiz, edition`,
  V0116_COLUMNS,
  V0115_COLUMNS,
  LEGACY_COLUMNS,
];

function parseQuiz(value: unknown): MythQuiz | null {
  if (!value || typeof value !== "object") return null;
  const [block] = parseStoredBody([{ ...(value as object), type: "check" }]);
  return block?.type === "check" ? block : null;
}

type ArticleRow = {
  id: string;
  slug: string;
  audience: string;
  category_id: string | null;
  title: string;
  excerpt: string;
  body: unknown;
  read_time: string | null;
  reviewed_by: string | null;
  image_url: string | null;
  featured: boolean;
  status: string;
  published_at: string | null;
  learning_categories: { name: string } | null;
  // Absent until migration 0115 is applied.
  start_point?: string | null;
  stages?: string[] | null;
  reviewer_credentials?: string | null;
  reviewed_on?: string | null;
  next_review_on?: string | null;
  sources?: unknown;
  // Absent until migration 0116 is applied.
  format?: string | null;
  // Absent until migration 0119 is applied.
  verdict?: string | null;
  verdict_note?: string | null;
  quiz?: unknown;
  edition?: number | null;
};

function mapArticleRow(row: ArticleRow): RealLearningArticle {
  return {
    id: row.id,
    slug: row.slug,
    audience: row.audience === "therapist" ? "therapist" : "parent",
    categoryId: row.category_id,
    categoryName: row.learning_categories?.name ?? null,
    title: row.title,
    excerpt: row.excerpt,
    body: parseStoredBody(row.body),
    readTime: row.read_time,
    reviewedBy: row.reviewed_by,
    imageUrl: row.image_url,
    featured: row.featured,
    status: row.status === "published" ? "published" : "draft",
    publishedAt: row.published_at,
    startPoint: isStartPoint(row.start_point) ? row.start_point : null,
    stages: (row.stages ?? []).filter(isStage),
    reviewerCredentials: row.reviewer_credentials ?? null,
    reviewedOn: row.reviewed_on ?? null,
    nextReviewOn: row.next_review_on ?? null,
    sources: Array.isArray(row.sources) ? row.sources.filter((s): s is string => typeof s === "string" && !!s.trim()) : [],
    format: isFormat(row.format) ? row.format : null,
    verdict: isVerdict(row.verdict) ? row.verdict : null,
    verdictNote: row.verdict_note ?? null,
    quiz: parseQuiz(row.quiz),
    edition: row.edition ?? null,
  };
}

/**
 * Runs an article query with the newest columns, stepping back through
 * COLUMN_SETS while the database lacks them (Postgres 42703, undefined
 * column). Migrations are applied by hand, so this keeps /learn working if
 * a deploy lands before its migration does.
 */
async function selectArticles<T>(
  run: (columns: string) => PromiseLike<{ data: T | null; error: { code?: string } | null }>
): Promise<{ data: T | null; error: { code?: string } | null }> {
  let result = await run(COLUMN_SETS[0]);
  for (const columns of COLUMN_SETS.slice(1)) {
    if (result.error?.code !== "42703") break;
    result = await run(columns);
  }
  return result;
}

/** Public categories for one audience. RLS allows anyone to read these -- see 0057. */
export async function getRealLearningCategories(audience: LearningAudience): Promise<RealLearningCategory[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("learning_categories")
    .select("id, name, audience, sort_order")
    .eq("audience", audience)
    .order("sort_order", { ascending: true });
  if (error || !data) return [];
  return data.map((row) => ({ id: row.id, name: row.name, audience, sortOrder: row.sort_order }));
}

/** Published articles for one audience, newest first. RLS restricts this to status = 'published' -- see 0057. */
export async function getRealLearningArticles(audience: LearningAudience): Promise<RealLearningArticle[]> {
  const supabase = await createClient();
  const { data, error } = await selectArticles<ArticleRow[]>((columns) =>
    supabase
      .from("learning_articles")
      .select(columns)
      .eq("audience", audience)
      .order("published_at", { ascending: false })
      .returns<ArticleRow[]>()
  );
  if (error || !data) return [];
  return data.map(mapArticleRow);
}

/** The one featured article for an audience, if any. Powers the /learn hero -- see FEATURED_ARTICLE's old role in src/data/articles.ts. */
export async function getRealFeaturedLearningArticle(audience: LearningAudience): Promise<RealLearningArticle | null> {
  const supabase = await createClient();
  const { data, error } = await selectArticles<ArticleRow>((columns) =>
    supabase
      .from("learning_articles")
      .select(columns)
      .eq("audience", audience)
      .eq("featured", true)
      .order("published_at", { ascending: false })
      .limit(1)
      .returns<ArticleRow[]>()
      .maybeSingle<ArticleRow>()
  );
  if (error || !data) return null;
  return mapArticleRow(data);
}

/** A single published article by slug. Returns null for drafts too -- RLS already hides them, this is the same shape either way. */
export async function getRealLearningArticleBySlug(slug: string): Promise<RealLearningArticle | null> {
  const supabase = await createClient();
  const { data, error } = await selectArticles<ArticleRow>((columns) =>
    supabase.from("learning_articles").select(columns).eq("slug", slug).maybeSingle<ArticleRow>()
  );
  if (error || !data) return null;
  return mapArticleRow(data);
}

/**
 * Up to `limit` other published articles to show under an article as
 * "keep reading" -- same category first, then topped up with the newest
 * from the same audience. Never includes the article itself.
 */
export async function getRelatedLearningArticles(
  article: Pick<RealLearningArticle, "id" | "audience" | "categoryId">,
  limit = 3
): Promise<RealLearningArticle[]> {
  const supabase = await createClient();
  const { data, error } = await selectArticles<ArticleRow[]>((columns) =>
    supabase
      .from("learning_articles")
      .select(columns)
      .eq("audience", article.audience)
      .eq("status", "published")
      .neq("id", article.id)
      .order("published_at", { ascending: false })
      .returns<ArticleRow[]>()
  );
  if (error || !data) return [];

  const all = data.map(mapArticleRow);
  const sameCategory = article.categoryId
    ? all.filter((a) => a.categoryId === article.categoryId)
    : [];
  const rest = all.filter((a) => !sameCategory.includes(a));
  return [...sameCategory, ...rest].slice(0, limit);
}

/** Admin-only: every article regardless of status, for the /admin/learning list. */
export async function getAllLearningArticlesForAdmin(): Promise<RealLearningArticle[]> {
  const admin = createAdminClient();
  const { data, error } = await selectArticles<ArticleRow[]>((columns) =>
    admin.from("learning_articles").select(columns).order("updated_at", { ascending: false }).returns<ArticleRow[]>()
  );
  if (error || !data) return [];
  return data.map(mapArticleRow);
}

/** Admin-only: a single article by id, including drafts, for the edit page. */
export async function getLearningArticleByIdForAdmin(id: string): Promise<RealLearningArticle | null> {
  const admin = createAdminClient();
  const { data, error } = await selectArticles<ArticleRow>((columns) =>
    admin.from("learning_articles").select(columns).eq("id", id).maybeSingle<ArticleRow>()
  );
  if (error || !data) return null;
  return mapArticleRow(data);
}

export interface LearningContentStats {
  publishedArticles: number;
  draftArticles: number;
  parentArticles: number;
  therapistArticles: number;
  courses: number;
  lessons: number;
  parentCategories: number;
  therapistCategories: number;
  /** Learning Paths (0118); 0 before that migration. */
  paths: number;
  /** Unread Myth Debugged suggestions (0119); 0 before that migration. */
  newMythSuggestions: number;
}

/** Admin-only: headline counts for the Learning Center content dashboard. */
export async function getLearningContentStats(): Promise<LearningContentStats> {
  const admin = createAdminClient();
  const [published, drafts, parent, therapist, courses, lessons, categories, paths, myths] = await Promise.all([
    admin.from("learning_articles").select("id", { count: "exact", head: true }).eq("status", "published"),
    admin.from("learning_articles").select("id", { count: "exact", head: true }).eq("status", "draft"),
    admin.from("learning_articles").select("id", { count: "exact", head: true }).eq("audience", "parent"),
    admin.from("learning_articles").select("id", { count: "exact", head: true }).eq("audience", "therapist"),
    admin.from("learning_courses").select("id", { count: "exact", head: true }),
    admin.from("learning_lessons").select("id", { count: "exact", head: true }),
    admin.from("learning_categories").select("audience"),
    admin.from("learning_paths").select("id", { count: "exact", head: true }),
    admin.from("myth_suggestions").select("id", { count: "exact", head: true }).eq("status", "new"),
  ]);

  const cats = categories.data ?? [];
  return {
    publishedArticles: published.count ?? 0,
    draftArticles: drafts.count ?? 0,
    parentArticles: parent.count ?? 0,
    therapistArticles: therapist.count ?? 0,
    courses: courses.count ?? 0,
    lessons: lessons.count ?? 0,
    parentCategories: cats.filter((c) => c.audience === "parent").length,
    therapistCategories: cats.filter((c) => c.audience === "therapist").length,
    paths: paths.count ?? 0,
    newMythSuggestions: myths.count ?? 0,
  };
}

/** Admin-only: every category across both audiences, for the category-manager section. */
export async function getAllLearningCategoriesForAdmin(): Promise<RealLearningCategory[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("learning_categories")
    .select("id, name, audience, sort_order")
    .order("audience", { ascending: true })
    .order("sort_order", { ascending: true });
  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    audience: row.audience === "therapist" ? "therapist" : "parent",
    sortOrder: row.sort_order,
  }));
}

/** Published Myth Debugged editions, in edition order (unnumbered ones last, newest first). */
export async function getMythEditions(): Promise<RealLearningArticle[]> {
  const articles = await getRealLearningArticles("parent");
  return articles
    .filter((a) => a.format === "beyond-the-myths")
    .sort((a, b) => (a.edition ?? Number.MAX_SAFE_INTEGER) - (b.edition ?? Number.MAX_SAFE_INTEGER));
}
