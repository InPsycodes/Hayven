import Link from "next/link";
import { redirect } from "next/navigation";

import { BrandMark } from "@/components/shared/brand-mark";
import { LogoutButton } from "@/components/shared/logout-button";
import { getSession } from "@/lib/auth/session";
import { getOwnedClinics } from "@/lib/clinic-workspace/access";

/** /clinic: straight into the clinic this person owns, or a choice if they own several. */
export default async function ClinicIndexPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const clinics = await getOwnedClinics(session.userId);
  if (clinics.length === 1) redirect(`/clinic/${clinics[0].id}`);

  return (
    <main id="main" className="mx-auto flex max-w-lg flex-col gap-6 px-5 py-12">
      <BrandMark />
      {clinics.length === 0 ? (
        <div className="flex flex-col gap-3">
          <h1 className="font-heading text-2xl text-care-ink">No clinic yet</h1>
          <p className="text-sm text-care-ink-soft">
            You don&apos;t manage a clinic on Hayven. If a clinic has invited you, open the link in their email.
          </p>
          {session.role === "therapist" && (
            <Link href="/therapist" className="text-sm text-care-accent-bright hover:text-care-ink">
              Go to your practice
            </Link>
          )}
          <LogoutButton className="w-fit text-care-ink-faint hover:text-care-ink" />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <h1 className="font-heading text-2xl text-care-ink">Your clinics</h1>
          <ul className="flex flex-col gap-2">
            {clinics.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/clinic/${c.id}`}
                  className="flex min-h-11 items-center rounded-xl border border-care-line/60 bg-care-surface px-4 text-sm text-care-ink hover:border-care-line"
                >
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </main>
  );
}
