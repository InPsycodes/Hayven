import { TherapistWaitlistTable } from "@/components/admin/therapist-waitlist-table";
import { SITE_URL } from "@/lib/seo/metadata";
import { getTherapistWaitlist } from "@/lib/therapist-waitlist/queries";

export default async function AdminTherapistWaitlistPage() {
  const entries = await getTherapistWaitlist();

  return (
    <div className="min-h-dvh overflow-y-auto bg-offwhite">
      <div className="p-6 md:p-8">
        <h1 className="font-heading text-xl text-charcoal">Therapist waiting list</h1>
        <p className="mt-1 max-w-[70ch] text-sm text-muted-foreground">
          Therapists who joined from the link you send them. Mark them contacted once you&apos;ve spoken, then send
          the invite when their place opens. When they sign up with the same email, they show as Applied.
        </p>
      </div>
      <div className="px-6 pb-8 md:px-8">
        <TherapistWaitlistTable entries={entries} joinUrl={`${SITE_URL}/join`} />
      </div>
    </div>
  );
}
