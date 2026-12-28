"use client";

import { useActionState } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AcceptState } from "@/lib/clinic-workspace/actions";

type Action = (prev: AcceptState, formData: FormData) => Promise<AcceptState>;

export function AcceptInviteForm({ action, clinicName }: { action: Action; clinicName: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-col gap-3">
      {state.error && (
        <p role="alert" className="rounded-sm bg-error/10 px-3 py-2 text-sm text-error-text">
          {state.error}
        </p>
      )}
      <Button type="submit" variant="accent" size="lg" disabled={pending} className="min-h-11 w-full px-5 sm:w-fit">
        {pending ? "Joining..." : `Join ${clinicName}`}
      </Button>
    </form>
  );
}

export function CreateAccountForm({ action, email }: { action: Action; email: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.error && (
        <p role="alert" className="rounded-sm bg-error/10 px-3 py-2 text-sm text-error-text">
          {state.error}
        </p>
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="invite-email" className="text-sm text-charcoal">Email</label>
        <Input id="invite-email" value={email} readOnly aria-readonly className="bg-muted text-ink-soft" />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="fullName" className="text-sm text-charcoal">Full name</label>
        <Input id="fullName" name="fullName" required minLength={2} maxLength={120} autoComplete="name" />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className="text-sm text-charcoal">Password</label>
        <Input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" aria-describedby="password-hint" />
        <span id="password-hint" className="text-xs text-ink-soft">
          At least 8 characters, with upper- and lower-case letters and a number.
        </span>
      </div>
      <label className="flex items-start gap-3 text-sm text-charcoal">
        <input type="checkbox" name="agree" required className="mt-0.5 size-5 shrink-0 accent-terracotta" />
        <span>
          I agree to the{" "}
          <Link href="/privacy" className="underline underline-offset-2">Privacy Policy</Link> and{" "}
          <Link href="/terms" className="underline underline-offset-2">Terms of Service</Link>.
        </span>
      </label>
      <Button type="submit" variant="accent" size="lg" disabled={pending} className="min-h-11 w-full px-5 sm:w-fit">
        {pending ? "Creating your account..." : "Create account and join"}
      </Button>
    </form>
  );
}
