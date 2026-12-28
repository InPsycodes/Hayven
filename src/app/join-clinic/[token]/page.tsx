import type { Metadata } from "next";
import Link from "next/link";

import { BrandMark } from "@/components/shared/brand-mark";
import { LogoutButton } from "@/components/shared/logout-button";
import { AcceptInviteForm, CreateAccountForm } from "@/components/clinic/join-clinic-forms";
import { getSession } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getInviteByToken } from "@/lib/clinic-workspace/queries";
import { acceptClinicInvite, createAccountAndAcceptInvite } from "@/lib/clinic-workspace/actions";
import { canAcceptWithRole, normaliseEmail, type InviteKind } from "@/lib/clinic-workspace/invite-rules";

export const metadata: Metadata = {
  title: "Clinic invite",
  // A personal link: keep it out of search engines and referrer headers.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const WHAT_IT_MEANS: Record<InviteKind, string[]> = {
  therapist: [
    "You join the clinic's team on Hayven.",
    "If you already use Hayven, you keep your account and your own practice.",
    "If the clinic names a supervisor for you, they can read the records of children in the clinic's care and sign off your reports for them. Your private clients stay private.",
  ],
  supervisor: [
    "You join the clinic's team on Hayven as a therapist and clinical supervisor.",
    "You'll sign off reports and can read records for children in the clinic's care, for the therapists the clinic asks you to supervise.",
    "If you already use Hayven, you keep your account and your own practice.",
  ],
  owner: [
    "You'll see who works at the clinic, how busy the team is, and whether session records are finished.",
    "You can invite staff and choose who supervises whom.",
    "Children's records, session notes and reports stay with their therapists and supervisors. You won't see them.",
  ],
};

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="min-h-dvh bg-offwhite px-5 py-10 text-charcoal">
      <div className="mx-auto flex max-w-lg flex-col gap-6">
        <BrandMark />
        {children}
      </div>
    </main>
  );
}

export default async function JoinClinicPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await getInviteByToken(token);

  if (!invite || invite.state !== "pending") {
    const message =
      invite?.state === "accepted"
        ? "This invite has already been used. Sign in to carry on."
        : invite?.state === "expired"
          ? "This invite has expired. Ask the clinic to send you a new one."
          : "This invite link isn't valid any more. Ask the clinic to send you a new one.";
    return (
      <Shell>
        <h1 className="font-heading text-2xl">Clinic invite</h1>
        <p className="text-sm text-ink-soft">{message}</p>
        <Link href="/login" className="text-sm text-terracotta underline underline-offset-2">Sign in</Link>
      </Shell>
    );
  }

  const session = await getSession();
  let signedInEmail: string | null = null;
  if (session) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    signedInEmail = data.user?.email ? normaliseEmail(data.user.email) : null;
  }
  const here = `/join-clinic/${token}`;

  return (
    <Shell>
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-[28px] leading-tight">{invite.clinicName} has invited you to Hayven</h1>
        {invite.invitedByName && <p className="text-sm text-ink-soft">Sent by {invite.invitedByName}, for {invite.email}.</p>}
      </div>

      <section aria-labelledby="what" className="rounded-xl border border-border bg-canvas-white p-5">
        <h2 id="what" className="text-sm font-semibold">What this means</h2>
        <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-sm leading-relaxed text-ink-soft">
          {WHAT_IT_MEANS[invite.kind].map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>

      {session ? (
        signedInEmail === invite.email ? (
          (() => {
            const eligible = canAcceptWithRole(invite.kind, session.role);
            return eligible.ok ? (
              <AcceptInviteForm action={acceptClinicInvite.bind(null, token)} clinicName={invite.clinicName} />
            ) : (
              <p role="alert" className="rounded-sm bg-error/10 px-3 py-2 text-sm text-error-text">{eligible.error}</p>
            );
          })()
        ) : (
          <div className="flex flex-col gap-3 text-sm">
            <p className="text-ink-soft">
              You&apos;re signed in with a different email. This invite is for <strong className="text-charcoal">{invite.email}</strong>.
              Sign out, then sign in or create an account with that email.
            </p>
            <LogoutButton className="w-fit text-terracotta" />
          </div>
        )
      ) : (
        <div className="flex flex-col gap-6">
          <section aria-labelledby="have-account" className="flex flex-col gap-2">
            <h2 id="have-account" className="font-heading text-lg">Already on Hayven?</h2>
            <p className="text-sm text-ink-soft">Sign in with {invite.email} and you&apos;ll come straight back here.</p>
            <Link
              href={`/login?next=${encodeURIComponent(here)}`}
              className="inline-flex min-h-11 w-fit items-center rounded-md border border-border bg-canvas-white px-5 text-sm font-medium hover:bg-muted"
            >
              Sign in
            </Link>
          </section>
          <section aria-labelledby="new-account" className="flex flex-col gap-3 border-t border-border pt-6">
            <h2 id="new-account" className="font-heading text-lg">New to Hayven</h2>
            {invite.kind !== "owner" && (
              <p className="text-sm text-ink-soft">
                After this you&apos;ll add your qualifications so Hayven can verify you, as every therapist does.
              </p>
            )}
            <CreateAccountForm action={createAccountAndAcceptInvite.bind(null, token)} email={invite.email} />
          </section>
        </div>
      )}
    </Shell>
  );
}
