"use server";

import { revalidatePath } from "next/cache";

import { getSession } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAuditEvent } from "@/lib/audit/log";
import { slugify } from "@/lib/slugify";
import { blocksToStored, quizTextToBlock, textToBlocks } from "./blocks";
import type { LearningAudience } from "./queries";
import { isFormat, isStage, isStartPoint, isVerdict } from "./taxonomy";

export type ActionResult<T = object> = { ok: true } & T | { ok: false; error: string };

/** Appends -2, -3, ... until the slug is free. Article volume here is small (tens, not thousands), so a loop of individual existence checks is simpler than a single clever query. */
async function uniqueSlug(admin: ReturnType<typeof createAdminClient>, base: string, excludeId?: string): Promise<string> {
  let candidate = base || "article";
  let n = 2;
  for (;;) {
    let query = admin.from("learning_articles").select("id").eq("slug", candidate);
    if (excludeId) query = query.neq("id", excludeId);
    const { data } = await query.maybeSingle();
    if (!data) return candidate;
    candidate = `${base}-${n}`;
    n += 1;
  }
}

export interface LearningArticleInput {
  title: string;
  audience: LearningAudience;
  categoryId: string | null;
  excerpt: string;
  /** The body in the editor's text syntax (src/lib/learning/blocks.ts); parsed here, never trusted as blocks. */
  bodyText: string;
  readTime: string;
  reviewedBy: string;
  imageUrl: string;
  startPoint: string;
  stages: string[];
  reviewerCredentials: string;
  /** YYYY-MM-DD or empty. */
  reviewedOn: string;
  nextReviewOn: string;
  /** One source per line. */
  sourcesText: string;
  /** An editorial format value, or empty for none. */
  format: string;
  /** Myth Debugged (0119): a verdict value or empty, its note, the quiz text, the edition number or empty. */
  verdict: string;
  verdictNote: string;
  quizText: string;
  edition: string;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function validateInput(input: LearningArticleInput): string | null {
  if (!input.title.trim()) return "Title is required.";
  if (!input.excerpt.trim()) return "Excerpt is required.";
  if (textToBlocks(input.bodyText).length === 0) return "Body can't be empty.";
  if (input.startPoint && !isStartPoint(input.startPoint)) return "Pick a valid starting point.";
  if (!input.stages.every(isStage)) return "Pick valid stages.";
  for (const d of [input.reviewedOn, input.nextReviewOn]) {
    if (d && (!DATE.test(d) || Number.isNaN(Date.parse(d)))) return "Dates must be real dates.";
  }
  if (input.sourcesText.length > 5000) return "Sources are too long.";
  if (input.format && !isFormat(input.format)) return "Pick a valid format.";
  if (input.verdict && !isVerdict(input.verdict)) return "Pick one of the five verdicts.";
  if (input.verdictNote.length > 600) return "Keep the verdict note under 600 characters.";
  if (input.quizText.trim() && !quizTextToBlock(input.quizText)) {
    return "The quiz needs a question, at least two options and one right answer marked with *.";
  }
  if (input.edition && !/^\d{1,3}$/.test(input.edition.trim())) return "The edition must be a number.";
  return null;
}

/**
 * The row to write, newest schema first: with the 0119 and 0116 columns, then
 * without each in turn, then only the original columns. The save steps down while the database
 * lacks a column (migrations are applied by hand).
 */
function articlePayloads(input: LearningArticleInput): object[] {
  const legacy = {
    audience: input.audience,
    category_id: input.categoryId,
    title: input.title.trim(),
    excerpt: input.excerpt.trim(),
    body: blocksToStored(textToBlocks(input.bodyText)),
    read_time: input.readTime.trim() || null,
    reviewed_by: input.reviewedBy.trim() || null,
    image_url: input.imageUrl.trim() || null,
  };
  const v2 = {
    start_point: input.startPoint || null,
    stages: input.stages,
    reviewer_credentials: input.reviewerCredentials.trim() || null,
    reviewed_on: input.reviewedOn || null,
    next_review_on: input.nextReviewOn || null,
    sources: input.sourcesText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean),
  };
  const v3 = { format: input.format || null };
  const quiz = quizTextToBlock(input.quizText);
  const v4 = {
    verdict: input.verdict || null,
    verdict_note: input.verdictNote.trim() || null,
    quiz: quiz ? { question: quiz.question, options: quiz.options, ...(quiz.why ? { why: quiz.why } : {}) } : null,
    edition: input.edition.trim() ? Number(input.edition.trim()) : null,
  };
  return [{ ...legacy, ...v2, ...v3, ...v4 }, { ...legacy, ...v2, ...v3 }, { ...legacy, ...v2 }, legacy];
}

/** Postgres 42703: a newer column isn't there yet. */
const missingColumn = (error: { code?: string } | null) => error?.code === "42703";

export async function createLearningArticle(input: LearningArticleInput): Promise<ActionResult<{ id: string }>> {
  const session = await getSession();
  if (!session || session.role !== "admin") return { ok: false, error: "Not authorized." };

  const validationError = validateInput(input);
  if (validationError) return { ok: false, error: validationError };

  const admin = createAdminClient();
  const slug = await uniqueSlug(admin, slugify(input.title));

  const [newest, ...older] = articlePayloads(input);
  const insert = (columns: object) =>
    admin
      .from("learning_articles")
      .insert({ slug, ...columns, status: "draft", created_by: session.userId })
      .select("id")
      .single();
  let { data, error } = await insert(newest);
  for (const columns of older) {
    if (!missingColumn(error)) break;
    ({ data, error } = await insert(columns));
  }
  if (error || !data) return { ok: false, error: error?.message ?? "Couldn't create the article." };

  await logAuditEvent({ actor: session, action: "learning_article.create", entityType: "learning_article", entityId: data.id });
  revalidatePath("/admin/learning");
  return { ok: true, id: data.id };
}

export async function updateLearningArticle(id: string, input: LearningArticleInput): Promise<ActionResult> {
  const session = await getSession();
  if (!session || session.role !== "admin") return { ok: false, error: "Not authorized." };

  const validationError = validateInput(input);
  if (validationError) return { ok: false, error: validationError };

  const admin = createAdminClient();
  const { data: existing } = await admin.from("learning_articles").select("title, slug").eq("id", id).maybeSingle();
  if (!existing) return { ok: false, error: "Article not found." };

  // Re-slugging on every title edit would break already-shared/indexed links,
  // so the slug only changes if the title changed enough to no longer match
  // its own slug's word-stem -- in practice: keep the existing slug unless
  // this is effectively a rename.
  const slug = slugify(input.title) === slugify(existing.title) ? existing.slug : await uniqueSlug(admin, slugify(input.title), id);

  const [newest, ...older] = articlePayloads(input);
  const update = (columns: object) =>
    admin
      .from("learning_articles")
      .update({ slug, ...columns, updated_at: new Date().toISOString() })
      .eq("id", id);
  let { error } = await update(newest);
  for (const columns of older) {
    if (!missingColumn(error)) break;
    ({ error } = await update(columns));
  }
  if (error) return { ok: false, error: error.message };

  await logAuditEvent({ actor: session, action: "learning_article.update", entityType: "learning_article", entityId: id });
  revalidatePath("/admin/learning");
  revalidatePath(`/admin/learning/${id}`);
  revalidatePath("/learn");
  revalidatePath(`/learn/${slug}`);
  return { ok: true };
}

export async function setLearningArticleStatus(id: string, status: "draft" | "published"): Promise<ActionResult> {
  const session = await getSession();
  if (!session || session.role !== "admin") return { ok: false, error: "Not authorized." };

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("learning_articles")
    .update({
      status,
      published_at: status === "published" ? new Date().toISOString() : null,
    })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: "Article not found." };

  await logAuditEvent({
    actor: session,
    action: status === "published" ? "learning_article.publish" : "learning_article.unpublish",
    entityType: "learning_article",
    entityId: id,
  });
  revalidatePath("/admin/learning");
  revalidatePath("/learn");
  return { ok: true };
}

export async function deleteLearningArticle(id: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session || session.role !== "admin") return { ok: false, error: "Not authorized." };

  const admin = createAdminClient();
  const { data, error } = await admin.from("learning_articles").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: "Article not found." };

  await logAuditEvent({ actor: session, action: "learning_article.delete", entityType: "learning_article", entityId: id });
  revalidatePath("/admin/learning");
  revalidatePath("/learn");
  return { ok: true };
}

export async function createLearningCategory(name: string, audience: LearningAudience): Promise<ActionResult<{ id: string }>> {
  const session = await getSession();
  if (!session || session.role !== "admin") return { ok: false, error: "Not authorized." };
  if (!name.trim()) return { ok: false, error: "Category name is required." };

  const admin = createAdminClient();
  const { data: existingCount } = await admin.from("learning_categories").select("id").eq("audience", audience);
  const { data, error } = await admin
    .from("learning_categories")
    .insert({ name: name.trim(), audience, sort_order: existingCount?.length ?? 0 })
    .select("id")
    .single();
  if (error || !data) {
    if (error?.code === "23505") return { ok: false, error: "This category already exists for this audience." };
    return { ok: false, error: error?.message ?? "Couldn't create the category." };
  }

  await logAuditEvent({ actor: session, action: "learning_category.create", entityType: "learning_category", entityId: data.id });
  revalidatePath("/admin/learning");
  return { ok: true, id: data.id };
}

export async function deleteLearningCategory(id: string): Promise<ActionResult> {
  const session = await getSession();
  if (!session || session.role !== "admin") return { ok: false, error: "Not authorized." };

  const admin = createAdminClient();
  const { data, error } = await admin.from("learning_categories").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: "Category not found." };

  await logAuditEvent({ actor: session, action: "learning_category.delete", entityType: "learning_category", entityId: id });
  revalidatePath("/admin/learning");
  return { ok: true };
}
