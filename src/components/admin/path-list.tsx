"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { useSubmitGuard } from "@/hooks/use-submit-guard";
import type { LearningPath } from "@/lib/learning/paths";
import { deletePath, setPathStatus } from "@/lib/learning/path-actions";

const ROW_COLS = "md:grid-cols-[1fr_120px_96px_auto]";

function PathRow({ path }: { path: LearningPath }) {
  const [status, setStatus] = useState(path.status);
  const [deleted, setDeleted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const statusGuard = useSubmitGuard();
  const deleteGuard = useSubmitGuard();

  if (deleted) return null;

  return (
    <div className={`grid gap-2 border-b border-charcoal/8 px-3 py-3 last:border-0 sm:items-center sm:gap-3 ${ROW_COLS}`}>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-charcoal">{path.title}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">/learn/paths/{path.slug}</p>
      </div>
      <span className="text-xs text-muted-foreground">
        {path.steps.length} step{path.steps.length === 1 ? "" : "s"}
      </span>
      <span>
        <StatusBadge tone={status === "published" ? "sage" : "amber"}>
          {status === "published" ? "Published" : "Draft"}
        </StatusBadge>
      </span>
      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        <Button asChild size="sm" variant="ghost" className="min-h-11 sm:min-h-0">
          <Link href={`/admin/learning/paths/${path.id}`}>Manage</Link>
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="min-h-11 sm:min-h-0"
          disabled={isPending}
          onClick={statusGuard.guard(() =>
            startTransition(async () => {
              const next = status === "published" ? "draft" : "published";
              const result = await setPathStatus(path.id, next);
              if (result.ok) setStatus(next);
              else setError(result.error);
              statusGuard.reset();
            })
          )}
        >
          {status === "published" ? "Unpublish" : "Publish"}
        </Button>
        <Button
          size="sm"
          variant="destructive"
          className="min-h-11 sm:min-h-0"
          disabled={isPending}
          onClick={deleteGuard.guard(() =>
            startTransition(async () => {
              if (!confirm(`Delete "${path.title}"? Parents' progress on it is deleted too. This can't be undone.`)) {
                deleteGuard.reset();
                return;
              }
              const result = await deletePath(path.id);
              if (result.ok) setDeleted(true);
              else setError(result.error);
              deleteGuard.reset();
            })
          )}
        >
          Delete
        </Button>
      </div>
      {error && <p className="text-xs text-error-text sm:col-span-full">{error}</p>}
    </div>
  );
}

export function PathList({ paths }: { paths: LearningPath[] }) {
  return (
    <div className="rounded-sm bg-white p-4 shadow-[0_1px_2px_rgba(26,26,26,.04),0_6px_16px_-10px_rgba(26,26,26,.15)] md:p-5">
      <div className={`hidden gap-3 border-b border-charcoal/10 px-3 pb-2 md:grid ${ROW_COLS}`}>
        {["Title", "Steps", "Status", ""].map((h, i) => (
          <span key={i} className={`label-micro text-muted-foreground ${i === 3 ? "text-right" : ""}`}>
            {h}
          </span>
        ))}
      </div>
      {paths.length === 0 ? (
        <p className="px-3 py-8 text-center text-sm text-muted-foreground">No paths yet.</p>
      ) : (
        paths.map((p) => <PathRow key={p.id} path={p} />)
      )}
    </div>
  );
}
