import { LearningAdminHeader } from "@/components/admin/learning-admin-header";
import { MythSuggestionList } from "@/components/admin/myth-suggestion-list";
import { getMythSuggestions } from "@/lib/learning/myth-queries";

export default async function AdminMythInboxPage() {
  const suggestions = await getMythSuggestions();

  return (
    <div className="min-h-dvh overflow-y-auto bg-offwhite">
      <LearningAdminHeader active="myths" />
      <div className="px-6 py-6 md:px-8">
        <p className="mb-4 text-sm text-muted-foreground">
          Beliefs parents have sent from the Myth Debugged page, anonymously. They may contain personal details despite
          the form&apos;s warning: never copy them into an article or share them outside the team.
        </p>
        <MythSuggestionList suggestions={suggestions} />
      </div>
    </div>
  );
}
