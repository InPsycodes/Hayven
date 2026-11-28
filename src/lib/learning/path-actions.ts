"use server";

import { revalidatePath } from "next/cache";

import { getSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAuditEvent } from "@/lib/audit/log";
import { slugify } from "@/lib/slugify";
import { isStage } from "./taxonomy";

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

async function requireAdmin() {
  const session = await getSession();
  return session && session.role === "admin" ? session : null;
}

function revalidatePaths(slug?: string) {
  revalidatePath("/admin/learning/paths");
  revalidatePath("/learn");
  if (slug) revalidatePath(`/learn/paths/${slug}`);
}

async function uniquePathSlug(admin: ReturnType<typeof createAdminClient>, base: string, excludeId?: string) {
  let candidate = base || "path";
  for (let n = 2; ; n++) {
    let query = admin.from("learning_paths").select("id").eq("slug", candidate);
    if (excludeId) query = query.neq("id", excludeId);
    const { data } = await query.maybeSingle();
    if (!data) return candidate;
    candidate = `${base}-${n}`;
  }
}

export interface PathInput {
  title: string;
  summary: string;
  stage: string;
  concern: string;
}

function validate(input: PathInput): string | null {
  if (!input.title.trim()) return "Title is required.";
  if (!input.summary.trim()) return "Summary is required.";
  if (!input.concern.trim()) return "Say what the path is about, e.g. “their speech”.";
  if (input.stage && !isStage(input.stage)) return "Pick a valid stage.";
  return null;
}

const columns = (input: PathInput) => ({
  title: input.title.trim(),
  summary: input.summary.trim(),
  stage: input.stage || null,
  concern: input.concern.trim(),
});

export async function createPath(input: PathInput): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorized." };
  const invalid = validate(input);
  if (invalid) return { ok: false, error: invalid };

  const admin = createAdminClient();
  const slug = await uniquePathSlug(admin, slugify(input.title));
  const { data, error } = await admin
    .from("learning_paths")
    .insert({ slug, ...columns(input), status: "draft", created_by: session.userId })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: error?.message ?? "Couldn't create the path." };

  await logAuditEvent({ actor: session, action: "learning_path.create", entityType: "learning_path", entityId: data.id });
  revalidatePaths();
  return { ok: true, id: data.id };
}

export async function updatePath(id: string, input: PathInput): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorized." };
  const invalid = validate(input);
  if (invalid) return { ok: false, error: invalid };

  const admin = createAdminClient();
  // Slugs stay fixed once created, so links parents have shared keep working.
  const { data, error } = await admin
    .from("learning_paths")
    .update({ ...columns(input), updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("slug")
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: "Path not found." };

  await logAuditEvent({ actor: session, action: "learning_path.update", entityType: "learning_path", entityId: id });
  revalidatePaths(data.slug);
  return { ok: true };
}

export async function setPathStatus(id: string, status: "draft" | "published"): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorized." };

  const admin = createAdminClient();
  if (status === "published") {
    const { count } = await admin.from("learning_path_steps").select("id", { count: "exact", head: true }).eq("path_id", id);
    if (!count) return { ok: false, error: "Add at least one step before publishing." };
  }
  const { data, error } = await admin
    .from("learning_paths")
    .update({ status, published_at: status === "published" ? new Date().toISOString() : null })
    .eq("id", id)
    .select("slug")
    .maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: "Path not found." };

  await logAuditEvent({
    actor: session,
    action: status === "published" ? "learning_path.publish" : "learning_path.unpublish",
    entityType: "learning_path",
    entityId: id,
  });
  revalidatePaths(data.slug);
  return { ok: true };
}

export async function deletePath(id: string): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorized." };

  const admin = createAdminClient();
  const { data, error } = await admin.from("learning_paths").delete().eq("id", id).select("slug").maybeSingle();
  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: "Path not found." };

  await logAuditEvent({ actor: session, action: "learning_path.delete", entityType: "learning_path", entityId: id });
  revalidatePaths(data.slug);
  return { ok: true };
}

export async function addPathStep(pathId: string, articleId: string, note: string): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorized." };

  const admin = createAdminClient();
  const { data: article } = await admin
    .from("learning_articles")
    .select("id, audience")
    .eq("id", articleId)
    .maybeSingle();
  if (!article || article.audience !== "parent") return { ok: false, error: "Pick a parent article." };

  const { count } = await admin.from("learning_path_steps").select("id", { count: "exact", head: true }).eq("path_id", pathId);
  const { error } = await admin
    .from("learning_path_steps")
    .insert({ path_id: pathId, article_id: articleId, note: note.trim() || null, sort_order: count ?? 0 });
  if (error) {
    if (error.code === "23505") return { ok: false, error: "That article is already a step in this path." };
    return { ok: false, error: error.message };
  }

  await logAuditEvent({ actor: session, action: "learning_path.step_add", entityType: "learning_path", entityId: pathId });
  revalidatePaths();
  revalidatePath(`/admin/learning/paths/${pathId}`);
  return { ok: true };
}

export async function updatePathStepNote(stepId: string, pathId: string, note: string): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorized." };

  const admin = createAdminClient();
  const { error } = await admin.from("learning_path_steps").update({ note: note.trim() || null }).eq("id", stepId);
  if (error) return { ok: false, error: error.message };
  revalidatePaths();
  revalidatePath(`/admin/learning/paths/${pathId}`);
  return { ok: true };
}

export async function removePathStep(stepId: string, pathId: string): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorized." };

  const admin = createAdminClient();
  const { error } = await admin.from("learning_path_steps").delete().eq("id", stepId);
  if (error) return { ok: false, error: error.message };

  await logAuditEvent({ actor: session, action: "learning_path.step_remove", entityType: "learning_path", entityId: pathId });
  revalidatePaths();
  revalidatePath(`/admin/learning/paths/${pathId}`);
  return { ok: true };
}

/** Saves a new step order: every step id of the path, first to last. */
export async function reorderPathSteps(pathId: string, orderedStepIds: string[]): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorized." };

  const admin = createAdminClient();
  const results = await Promise.all(
    orderedStepIds.map((id, i) =>
      admin.from("learning_path_steps").update({ sort_order: i }).eq("id", id).eq("path_id", pathId)
    )
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return { ok: false, error: failed.error.message };
  revalidatePaths();
  revalidatePath(`/admin/learning/paths/${pathId}`);
  return { ok: true };
}

/**
 * A parent ticks a step done (or undoes it). Runs as the signed-in user, so
 * RLS (0118) is what limits it to their own progress.
 */
export async function setPathStepComplete(stepId: string, complete: boolean): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Sign in to save your progress." };

  const supabase = await createClient();
  const { error } = complete
    ? await supabase
        .from("learning_path_progress")
        .upsert({ user_id: session.userId, step_id: stepId }, { onConflict: "user_id,step_id", ignoreDuplicates: true })
    : await supabase.from("learning_path_progress").delete().eq("user_id", session.userId).eq("step_id", stepId);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/learn/paths", "layout");
  return { ok: true };
}
