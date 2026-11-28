"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { IconArrowDown, IconArrowUp } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSubmitGuard } from "@/hooks/use-submit-guard";
import type { PathStep } from "@/lib/learning/paths";
import { addPathStep, removePathStep, reorderPathSteps, updatePathStepNote } from "@/lib/learning/path-actions";

export interface ArticleOption {
  id: string;
  title: string;
  published: boolean;
}

function StepRow({
  step,
  index,
  count,
  pathId,
  onMove,
  busy,
}: {
  step: PathStep;
  index: number;
  count: number;
  pathId: string;
  onMove: (from: number, to: number) => void;
  busy: boolean;
}) {
  const router = useRouter();
  const [note, setNote] = useState(step.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { guard, reset } = useSubmitGuard();
  const changed = note.trim() !== (step.note ?? "");

  return (
    <li className="flex flex-col gap-2 rounded-sm px-3 py-3 ring-1 ring-border">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 font-mono text-xs text-muted-foreground tabular-nums">{index + 1}</span>
        <span className="flex-1 text-sm font-medium text-charcoal">{step.title}</span>
        <div className="flex gap-1">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={`Move "${step.title}" up`}
            disabled={busy || index === 0}
            onClick={() => onMove(index, index - 1)}
          >
            <IconArrowUp size={15} />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={`Move "${step.title}" down`}
            disabled={busy || index === count - 1}
            onClick={() => onMove(index, index + 1)}
          >
            <IconArrowDown size={15} />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isPending || busy}
            onClick={guard(() =>
              startTransition(async () => {
                const result = await removePathStep(step.id, pathId);
                reset();
                if (!result.ok) setError(result.error);
                else router.refresh();
              })
            )}
          >
            Remove
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 pl-6">
        <label htmlFor={`note-${step.id}`} className="sr-only">
          Why this step matters
        </label>
        <Input
          id={`note-${step.id}`}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Why this step matters (optional; the article excerpt shows otherwise)"
          className="min-w-0 flex-1"
        />
        {changed && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={guard(() =>
              startTransition(async () => {
                const result = await updatePathStepNote(step.id, pathId, note);
                reset();
                if (!result.ok) setError(result.error);
                else router.refresh();
              })
            )}
          >
            Save note
          </Button>
        )}
      </div>
      {error && <p className="pl-6 text-xs text-error-text">{error}</p>}
    </li>
  );
}

/**
 * The steps of a path: existing parent articles in order. Drafts can be
 * added (to build a path ahead of review) but only published articles show
 * to parents.
 */
export function PathStepManager({
  pathId,
  steps,
  articles,
}: {
  pathId: string;
  steps: PathStep[];
  articles: ArticleOption[];
}) {
  const router = useRouter();
  const [articleId, setArticleId] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const addGuard = useSubmitGuard();
  const moveGuard = useSubmitGuard();

  const used = new Set(steps.map((s) => s.articleId));
  const available = articles.filter((a) => !used.has(a.id));

  const move = moveGuard.guard((from: number, to: number) => {
    const ids = steps.map((s) => s.id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    startTransition(async () => {
      const result = await reorderPathSteps(pathId, ids);
      moveGuard.reset();
      if (!result.ok) setError(result.error);
      else router.refresh();
    });
  });

  return (
    <div className="flex flex-col gap-5">
      {steps.length === 0 ? (
        <p className="text-sm text-muted-foreground">No steps yet. Add the first article below.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {steps.map((step, i) => (
            <StepRow
              key={step.id}
              step={step}
              index={i}
              count={steps.length}
              pathId={pathId}
              onMove={move}
              busy={isPending}
            />
          ))}
        </ol>
      )}

      <form
        className="flex flex-col gap-3 rounded-sm bg-offwhite/60 p-4 ring-1 ring-border"
        onSubmit={addGuard.guard((e: React.FormEvent) => {
          e.preventDefault();
          if (!articleId) return addGuard.reset();
          setError(null);
          startTransition(async () => {
            const result = await addPathStep(pathId, articleId, note);
            addGuard.reset();
            if (!result.ok) {
              setError(result.error);
              return;
            }
            setArticleId("");
            setNote("");
            router.refresh();
          });
        })}
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="step-article">Add an article as the next step</Label>
          <Select value={articleId} onValueChange={setArticleId}>
            <SelectTrigger className="w-full" id="step-article">
              <SelectValue placeholder="Choose a parent article" />
            </SelectTrigger>
            <SelectContent>
              {available.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.title}
                  {a.published ? "" : " (draft)"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="step-note">Why this step matters (optional)</Label>
          <Input id="step-note" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <Button type="submit" size="sm" variant="accent" disabled={isPending || !articleId} className="w-fit">
          Add step
        </Button>
      </form>
      {error && <p className="text-sm text-error-text">{error}</p>}
    </div>
  );
}
