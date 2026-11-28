import { describe, it, expect, afterEach } from "vitest";
import { createClient as createAnonClient } from "@supabase/supabase-js";

import { createTestParent, makeAdmin, signInAs, signOut, cleanupAll, testAdminClient, trackForCleanup } from "./helpers";
import { currentUser } from "./mocks";
import { createPath, setPathStepComplete } from "@/lib/learning/path-actions";
import { getCompletedStepIds, getPublishedPathBySlug } from "@/lib/learning/paths";

const admin = testAdminClient;
const anon = () => createAnonClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

afterEach(async () => {
  signOut();
  await cleanupAll();
});

async function article(status: "published" | "draft") {
  const { data, error } = await admin
    .from("learning_articles")
    .insert({
      slug: `itest-article-${uid()}`,
      audience: "parent",
      title: `Test article (${status})`,
      excerpt: "Excerpt.",
      body: ["A paragraph."],
      status,
      published_at: status === "published" ? new Date().toISOString() : null,
    })
    .select("id, slug")
    .single();
  if (error || !data) throw new Error(`article insert failed: ${error?.message}`);
  trackForCleanup("learning_articles", data.id);
  return data;
}

/** A path with a published step and a step whose article is still a draft. */
async function path(status: "published" | "draft") {
  const published = await article("published");
  const draft = await article("draft");
  const { data: p, error } = await admin
    .from("learning_paths")
    .insert({
      slug: `itest-path-${uid()}`,
      title: "Test path",
      summary: "Summary.",
      concern: "testing",
      status,
      published_at: status === "published" ? new Date().toISOString() : null,
    })
    .select("id, slug")
    .single();
  if (error || !p) throw new Error(`path insert failed: ${error?.message}`);
  trackForCleanup("learning_paths", p.id);
  const { data: steps } = await admin
    .from("learning_path_steps")
    .insert([
      { path_id: p.id, article_id: published.id, sort_order: 0 },
      { path_id: p.id, article_id: draft.id, sort_order: 1 },
    ])
    .select("id, article_id");
  const publishedStep = steps!.find((s) => s.article_id === published.id)!;
  return { path: p, publishedStep };
}

describe("Learning Paths (0118): who can see what", () => {
  it("logged-out visitors read a published path, minus steps whose article is a draft", async () => {
    const { path: p } = await path("published");
    currentUser.client = anon() as unknown as typeof currentUser.client;

    const loaded = await getPublishedPathBySlug(p.slug);

    expect(loaded?.steps).toHaveLength(1);
    expect(loaded?.steps[0].title).toBe("Test article (published)");
  });

  it("logged-out visitors can't see a draft path or its steps", async () => {
    const { path: p } = await path("draft");
    const client = anon();
    const { data: paths } = await client.from("learning_paths").select("id").eq("id", p.id);
    const { data: steps } = await client.from("learning_path_steps").select("id").eq("path_id", p.id);
    expect(paths).toEqual([]);
    expect(steps).toEqual([]);
  });

  it("logged-out visitors can't write paths or read anyone's progress", async () => {
    const client = anon();
    const { error } = await client
      .from("learning_paths")
      .insert({ slug: `itest-anon-${uid()}`, title: "x", summary: "x", concern: "x" });
    expect(error).not.toBeNull();
    const { data } = await client.from("learning_path_progress").select("id").limit(1);
    expect(data ?? []).toEqual([]);
  });
});

describe("Learning Paths: progress is private", () => {
  it("a parent saves and undoes their own step, and another parent can't see it", async () => {
    const { publishedStep } = await path("published");
    const parentA = await createTestParent();
    const parentB = await createTestParent();

    await signInAs(parentA);
    expect((await setPathStepComplete(publishedStep.id, true)).ok).toBe(true);
    expect((await setPathStepComplete(publishedStep.id, true)).ok).toBe(true); // twice is fine
    expect([...(await getCompletedStepIds(parentA.userId, [publishedStep.id]))]).toEqual([publishedStep.id]);

    const asB = await signInAs(parentB);
    const { data: seenByB } = await asB.from("learning_path_progress").select("id").eq("step_id", publishedStep.id);
    expect(seenByB).toEqual([]);

    await signInAs(parentA);
    expect((await setPathStepComplete(publishedStep.id, false)).ok).toBe(true);
    expect((await getCompletedStepIds(parentA.userId, [publishedStep.id])).size).toBe(0);
  });
});

describe("Learning Paths: only admins manage them", () => {
  it("refuses a parent and accepts an admin", async () => {
    const parent = await createTestParent();
    await signInAs(parent);
    const refused = await createPath({ title: "Nope", summary: "x", concern: "x", stage: "" });
    expect(refused.ok).toBe(false);

    const adminUser = await createTestParent();
    await makeAdmin(adminUser.userId);
    await signInAs(adminUser);
    const created = await createPath({ title: `Admin path ${uid()}`, summary: "x", concern: "their speech", stage: "toddler" });
    expect(created.ok).toBe(true);
    if (created.ok) trackForCleanup("learning_paths", created.id);
  });
});
