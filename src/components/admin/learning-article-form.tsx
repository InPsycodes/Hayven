"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ContentBlocks } from "@/components/learn/content-blocks";
import { useSubmitGuard } from "@/hooks/use-submit-guard";
import { BODY_SYNTAX_HELP, blocksToText, quizBlockToText, quizTextToBlock, textToBlocks } from "@/lib/learning/blocks";
import { FORMATS, MYTH_FORMAT, START_POINTS, STAGES, VERDICTS } from "@/lib/learning/taxonomy";
import type { RealLearningArticle, RealLearningCategory, LearningAudience } from "@/lib/learning/queries";
import { createLearningArticle, updateLearningArticle, type LearningArticleInput } from "@/lib/learning/actions";

const NO_START = "none";
const NO_FORMAT = "none";
const NO_VERDICT = "none";

export function LearningArticleForm({
  article,
  categories,
}: {
  article?: RealLearningArticle;
  categories: RealLearningCategory[];
}) {
  const router = useRouter();
  const [audience, setAudience] = useState<LearningAudience>(article?.audience ?? "parent");
  const [categoryId, setCategoryId] = useState<string>(article?.categoryId ?? "");
  const [title, setTitle] = useState(article?.title ?? "");
  const [excerpt, setExcerpt] = useState(article?.excerpt ?? "");
  const [bodyText, setBodyText] = useState(blocksToText(article?.body ?? []));
  const [readTime, setReadTime] = useState(article?.readTime ?? "");
  const [reviewedBy, setReviewedBy] = useState(article?.reviewedBy ?? "");
  const [imageUrl, setImageUrl] = useState(article?.imageUrl ?? "");
  const [startPoint, setStartPoint] = useState<string>(article?.startPoint ?? NO_START);
  const [stages, setStages] = useState<string[]>(article?.stages ?? []);
  const [reviewerCredentials, setReviewerCredentials] = useState(article?.reviewerCredentials ?? "");
  const [reviewedOn, setReviewedOn] = useState(article?.reviewedOn ?? "");
  const [nextReviewOn, setNextReviewOn] = useState(article?.nextReviewOn ?? "");
  const [sourcesText, setSourcesText] = useState((article?.sources ?? []).join("\n"));
  const [format, setFormat] = useState<string>(article?.format ?? NO_FORMAT);
  const [verdict, setVerdict] = useState<string>(article?.verdict ?? NO_VERDICT);
  const [verdictNote, setVerdictNote] = useState(article?.verdictNote ?? "");
  const [quizText, setQuizText] = useState(quizBlockToText(article?.quiz ?? null));
  const [edition, setEdition] = useState(article?.edition ? String(article.edition) : "");
  const [showPreview, setShowPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { guard, reset } = useSubmitGuard();

  const audienceCategories = categories.filter((c) => c.audience === audience);
  const isMyth = format === MYTH_FORMAT;
  const quizPreview = quizText.trim() ? quizTextToBlock(quizText) : null;
  const previewBlocks = useMemo(() => (showPreview ? textToBlocks(bodyText) : []), [showPreview, bodyText]);

  const handleSubmit = guard((e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const input: LearningArticleInput = {
      title,
      audience,
      categoryId: categoryId || null,
      excerpt,
      bodyText,
      readTime,
      reviewedBy,
      imageUrl,
      startPoint: audience === "parent" && startPoint !== NO_START ? startPoint : "",
      stages: audience === "parent" ? stages : [],
      reviewerCredentials,
      reviewedOn,
      nextReviewOn,
      sourcesText,
      format: format === NO_FORMAT ? "" : format,
      // Myth Debugged fields only count on a Myth Debugged edition.
      verdict: isMyth && verdict !== NO_VERDICT ? verdict : "",
      verdictNote: isMyth ? verdictNote : "",
      quizText: isMyth ? quizText : "",
      edition: isMyth ? edition : "",
    };
    startTransition(async () => {
      const result = article ? await updateLearningArticle(article.id, input) : await createLearningArticle(input);
      if (!result.ok) {
        setError(result.error);
        reset();
        return;
      }
      router.push("/admin/learning");
      router.refresh();
    });
  });

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="audience">Audience</Label>
          <Select
            value={audience}
            onValueChange={(v) => {
              setAudience(v as LearningAudience);
              setCategoryId("");
            }}
          >
            <SelectTrigger className="w-full" id="audience">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="parent">Parent</SelectItem>
              <SelectItem value="therapist">Therapist</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="category">Topic</Label>
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger className="w-full" id="category">
              <SelectValue placeholder="No topic" />
            </SelectTrigger>
            <SelectContent>
              {audienceCategories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {audienceCategories.length === 0 && (
            <p className="text-xs text-muted-foreground">No topics yet for this audience -- add one first.</p>
          )}
        </div>
      </div>

      {audience === "parent" && (
        <div className="grid gap-4 rounded-xl border border-border p-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="startPoint">Starting point</Label>
            <Select value={startPoint} onValueChange={setStartPoint}>
              <SelectTrigger className="w-full" id="startPoint">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_START}>Not listed under a starting point</SelectItem>
                {START_POINTS.map((p) => (
                  <SelectItem key={p.value} value={p.value}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Which &ldquo;Where would you like to start?&rdquo; card it appears under.</p>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Developmental stages</legend>
            {STAGES.map((s) => (
              <label key={s.value} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={stages.includes(s.value)}
                  onChange={(e) =>
                    setStages((prev) => (e.target.checked ? [...prev, s.value] : prev.filter((v) => v !== s.value)))
                  }
                  className="size-4 accent-terracotta"
                />
                {s.label} ({s.range})
              </label>
            ))}
            <p className="text-xs text-muted-foreground">Leave all unticked if it applies to any age.</p>
          </fieldset>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="format">Editorial format</Label>
        <Select value={format} onValueChange={setFormat}>
          <SelectTrigger className="w-full sm:max-w-sm" id="format">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_FORMAT}>No format label</SelectItem>
            {FORMATS.map((f) => (
              <SelectItem key={f.value} value={f.value}>
                {f.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">Shown above the title. See the editorial style guide, section 4.</p>
      </div>

      {isMyth && (
        <fieldset className="flex flex-col gap-4 rounded-xl border border-terracotta/40 p-4">
          <legend className="px-1 text-sm font-medium">Myth Debugged</legend>
          <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
            <div className="flex flex-col gap-2">
              <Label htmlFor="verdict">The Hayven verdict</Label>
              <Select value={verdict} onValueChange={setVerdict}>
                <SelectTrigger className="w-full" id="verdict">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_VERDICT}>No verdict yet</SelectItem>
                  {VERDICTS.map((v) => (
                    <SelectItem key={v.value} value={v.value}>
                      {v.label}: {v.meaning}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="edition">Edition</Label>
              <Input id="edition" inputMode="numeric" value={edition} onChange={(e) => setEdition(e.target.value)} placeholder="1" />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="verdictNote">Verdict explanation</Label>
            <Textarea
              id="verdictNote"
              value={verdictNote}
              onChange={(e) => setVerdictNote(e.target.value)}
              rows={2}
              placeholder="One or two sentences shown under the verdict stamp and on the share image."
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="quiz">Myth or Fact? (shown before the article)</Label>
            <Textarea
              id="quiz"
              value={quizText}
              onChange={(e) => setQuizText(e.target.value)}
              rows={5}
              className="font-mono text-[13px] leading-relaxed"
              placeholder={"The claim, as a parent would hear it\n- It's a fact\n* It's a myth\n- Not sure\nWhy: what the reader sees after answering"}
            />
            <p className="text-xs text-muted-foreground">
              {quizText.trim()
                ? quizPreview
                  ? `Quiz OK: ${quizPreview.options.length} options, right answer “${quizPreview.options.find((o) => o.correct)?.text}”.`
                  : "Needs a claim on the first line, at least two options, and the right one starting with *."
                : "Optional. The claim on the first line, options starting with - , the evidence-based answer starting with *."}
            </p>
          </div>
          <p className="text-xs text-muted-foreground">
            Only publish once the verdict and every clinical statement are approved by the clinical reviewer.
          </p>
        </fieldset>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="title">Title</Label>
        <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="excerpt">Excerpt</Label>
        <Textarea
          id="excerpt"
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
          rows={2}
          required
          placeholder="One or two sentences shown in article lists and under the title."
        />
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="body">Body</Label>
          <Button type="button" variant="ghost" size="sm" onClick={() => setShowPreview((v) => !v)}>
            {showPreview ? "Hide preview" : "Show preview"}
          </Button>
        </div>
        <Textarea
          id="body"
          value={bodyText}
          onChange={(e) => setBodyText(e.target.value)}
          rows={18}
          required
          className="font-mono text-[13px] leading-relaxed"
          placeholder="Write in paragraphs, separated by a blank line."
        />
        <details className="rounded-lg border border-border px-3 py-2 text-xs text-muted-foreground">
          <summary className="cursor-pointer font-medium text-charcoal">Formatting: headings, lists, boxes, tables</summary>
          <pre className="mt-2 overflow-x-auto font-mono text-[12px] leading-relaxed whitespace-pre-wrap">{BODY_SYNTAX_HELP}</pre>
        </details>
        {showPreview && (
          <div className="learn-paper rounded-2xl p-6 ring-1 ring-border">
            {previewBlocks.length ? (
              <ContentBlocks blocks={previewBlocks} lead />
            ) : (
              <p className="text-sm text-ink-soft">Nothing to preview yet.</p>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="readTime">Read time (optional)</Label>
          <Input id="readTime" value={readTime} onChange={(e) => setReadTime(e.target.value)} placeholder="Worked out from the text if blank" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="imageUrl">Image URL (optional)</Label>
          <Input id="imageUrl" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="/images/learn-example.jpg" />
        </div>
      </div>

      <fieldset className="flex flex-col gap-4 rounded-xl border border-border p-4">
        <legend className="px-1 text-sm font-medium">Clinical review</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="reviewedBy">Reviewed by</Label>
            <Input
              id="reviewedBy"
              value={reviewedBy}
              onChange={(e) => setReviewedBy(e.target.value)}
              placeholder="Dr Jane Doe, speech and language therapist"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="reviewerCredentials">Credentials and registration</Label>
            <Input
              id="reviewerCredentials"
              value={reviewerCredentials}
              onChange={(e) => setReviewerCredentials(e.target.value)}
              placeholder="PhD, registered with ..."
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="reviewedOn">Reviewed on</Label>
            <Input id="reviewedOn" type="date" value={reviewedOn} onChange={(e) => setReviewedOn(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="nextReviewOn">Next review due</Label>
            <Input id="nextReviewOn" type="date" value={nextReviewOn} onChange={(e) => setNextReviewOn(e.target.value)} />
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="sources">Sources (one per line)</Label>
          <Textarea id="sources" value={sourcesText} onChange={(e) => setSourcesText(e.target.value)} rows={3} />
        </div>
        <p className="text-xs text-muted-foreground">
          Shown to readers under &ldquo;Who reviewed this&rdquo;. Only publish clinical content after it has been reviewed.
        </p>
      </fieldset>

      {error && <p className="text-sm text-error-text">{error}</p>}

      <div className="flex gap-2">
        <Button type="submit" variant="accent" disabled={isPending}>
          {isPending ? "Saving..." : article ? "Save changes" : "Create draft"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => router.push("/admin/learning")} disabled={isPending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
