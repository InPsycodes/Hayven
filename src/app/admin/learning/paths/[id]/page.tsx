import Link from "next/link";
import { notFound } from "next/navigation";

import { PathForm } from "@/components/admin/path-form";
import { PathStepManager } from "@/components/admin/path-step-manager";
import { getPathForAdmin } from "@/lib/learning/paths";
import { getAllLearningArticlesForAdmin } from "@/lib/learning/queries";

export default async function EditPathPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [path, articles] = await Promise.all([getPathForAdmin(id), getAllLearningArticlesForAdmin()]);
  if (!path) notFound();

  const options = articles
    .filter((a) => a.audience === "parent")
    .map((a) => ({ id: a.id, title: a.title, published: a.status === "published" }));

  return (
    <div className="min-h-dvh overflow-y-auto bg-offwhite">
      <div className="p-6 md:p-8">
        <h1 className="font-heading text-xl text-charcoal">Edit Learning Path</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          /learn/paths/{path.slug} · {path.status === "published" ? "Published" : "Draft"}
          {path.status === "published" && (
            <>
              {" · "}
              <Link href={`/learn/paths/${path.slug}`} className="text-rust-dark underline">
                View live
              </Link>
            </>
          )}
        </p>
      </div>
      <div className="flex flex-col gap-6 px-6 pb-8 md:px-8">
        <section className="max-w-2xl rounded-sm bg-white p-5 shadow-[0_1px_2px_rgba(26,26,26,.04),0_6px_16px_-10px_rgba(26,26,26,.15)] md:p-6">
          <PathForm path={path} />
        </section>

        <section className="max-w-2xl rounded-sm bg-white p-5 shadow-[0_1px_2px_rgba(26,26,26,.04),0_6px_16px_-10px_rgba(26,26,26,.15)] md:p-6">
          <h2 className="label-micro text-rust-dark">Steps</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Each step is a parent article. Draft articles can be added while you build the path, but parents only see
            published ones. Publish or unpublish the path from the Paths list.
          </p>
          <div className="mt-5">
            <PathStepManager pathId={path.id} steps={path.steps} articles={options} />
          </div>
        </section>
      </div>
    </div>
  );
}
