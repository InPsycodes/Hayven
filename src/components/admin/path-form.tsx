"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSubmitGuard } from "@/hooks/use-submit-guard";
import { STAGES } from "@/lib/learning/taxonomy";
import type { LearningPath } from "@/lib/learning/paths";
import { createPath, updatePath } from "@/lib/learning/path-actions";

const ANY_AGE = "any";

export function PathForm({ path }: { path?: LearningPath }) {
  const router = useRouter();
  const [title, setTitle] = useState(path?.title ?? "");
  const [summary, setSummary] = useState(path?.summary ?? "");
  const [stage, setStage] = useState<string>(path?.stage ?? ANY_AGE);
  const [concern, setConcern] = useState(path?.concern ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();
  const { guard, reset } = useSubmitGuard();

  const handleSubmit = guard((e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);
    const input = { title, summary, concern, stage: stage === ANY_AGE ? "" : stage };
    startTransition(async () => {
      const result = path ? await updatePath(path.id, input) : await createPath(input);
      reset();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if ("id" in result) router.push(`/admin/learning/paths/${result.id}`);
      else {
        setSaved(true);
        router.refresh();
      }
    });
  });

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="path-title">Title</Label>
        <Input
          id="path-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Speech and language at age 2"
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="path-summary">Summary</Label>
        <Textarea
          id="path-summary"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          rows={3}
          required
          placeholder="Six short steps for parents wondering about their toddler's talking."
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="path-stage">Stage</Label>
          <Select value={stage} onValueChange={setStage}>
            <SelectTrigger className="w-full" id="path-stage">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY_AGE}>Any age</SelectItem>
              {STAGES.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label} ({s.range})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="path-concern">About (what the parent is noticing)</Label>
          <Input
            id="path-concern"
            value={concern}
            onChange={(e) => setConcern(e.target.value)}
            placeholder="their speech"
            required
          />
        </div>
      </div>
      {error && <p className="text-sm text-error-text">{error}</p>}
      {saved && <p className="text-sm text-success-text">Saved.</p>}
      <div className="flex gap-2">
        <Button type="submit" variant="accent" disabled={isPending}>
          {isPending ? "Saving..." : path ? "Save changes" : "Create draft"}
        </Button>
        {!path && (
          <Button type="button" variant="ghost" onClick={() => router.push("/admin/learning/paths")} disabled={isPending}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
