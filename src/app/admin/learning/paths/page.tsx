import { LearningAdminHeader } from "@/components/admin/learning-admin-header";
import { PathList } from "@/components/admin/path-list";
import { getAllPathsForAdmin } from "@/lib/learning/paths";

export default async function AdminPathsPage() {
  const paths = await getAllPathsForAdmin();

  return (
    <div className="min-h-dvh overflow-y-auto bg-offwhite">
      <LearningAdminHeader active="paths" action={{ label: "New path", href: "/admin/learning/paths/new" }} />

      <div className="px-6 py-6 md:px-8">
        <p className="mb-4 text-sm text-muted-foreground">
          Learning Paths guide parents through existing articles one step at a time. Only publish a path once every
          step is a published, clinically reviewed article.
        </p>
        <PathList paths={paths} />
      </div>
    </div>
  );
}
