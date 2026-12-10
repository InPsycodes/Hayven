"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { IconCheck } from "@tabler/icons-react";

import { FieldError } from "@/components/ui/field-error";
import { joinTherapistWaitlist, type JoinWaitlistState } from "@/lib/therapist-waitlist/actions";
import { NIGERIAN_STATES, PROFESSIONS, SESSION_MODES, WAITLIST_BODIES, YEARS } from "@/lib/therapist-waitlist/options";
import { cn } from "@/lib/utils";

const initialState: JoinWaitlistState = {};

const FIELD =
  "h-12 w-full min-w-0 rounded-xl border border-[#d6cbb6] bg-white px-3.5 text-base text-charcoal placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-terracotta aria-invalid:border-error";
const LABEL = "mb-1.5 block text-sm font-medium text-charcoal";

export function TherapistWaitlistForm() {
  const [state, formAction, isPending] = useActionState(joinTherapistWaitlist, initialState);
  const [mode, setMode] = useState(state.values?.mode ?? "");
  const errors = state.fieldErrors ?? {};
  const v = state.values ?? {};

  if (state.ok) {
    return (
      <div role="status" className="flex flex-col gap-4 py-2">
        <span className="flex size-13 items-center justify-center rounded-full bg-success/15">
          <IconCheck size={26} stroke={2.2} className="text-success-text" aria-hidden />
        </span>
        <h2 className="font-heading text-[1.75rem] leading-tight text-charcoal">You&apos;re on the list.</h2>
        <p className="text-[0.97rem] leading-relaxed text-ink-soft">
          We&apos;ve sent a confirmation to your email. When your group opens, we&apos;ll message you on WhatsApp and
          email you a link to apply.
        </p>
        <p className="text-[0.97rem] leading-relaxed text-ink-soft">
          While you wait, it helps to have these ready: your licence or registration certificate, your membership
          number, and proof of professional indemnity insurance.
        </p>
        <Link href="/for-therapists" className="text-sm font-medium text-terracotta hover:text-rust-dark">
          How Hayven works for therapists
        </Link>
      </div>
    );
  }

  // Keyed on the last submission so a failed submit re-renders the fields
  // with what was typed (defaultValue only applies on mount).
  const formKey = JSON.stringify(v);

  return (
    <form key={formKey} action={formAction} noValidate className="flex flex-col gap-4.5">
      <div>
        <h2 className="font-heading text-[1.6rem] text-charcoal">Join the waiting list</h2>
        <p className="mt-1 text-sm text-ink-soft">All fields are required unless marked optional.</p>
      </div>

      {/* Honeypot: hidden from people and screen readers. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="wl-website">Website</label>
        <input id="wl-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div>
        <label htmlFor="wl-name" className={LABEL}>
          Full name
        </label>
        <input
          id="wl-name"
          name="fullName"
          autoComplete="name"
          placeholder="As it appears on your licence"
          defaultValue={v.fullName}
          aria-invalid={Boolean(errors.fullName)}
          aria-describedby="wl-name-error"
          className={FIELD}
        />
        <FieldError id="wl-name-error">{errors.fullName}</FieldError>
      </div>

      <div className="grid gap-4.5 sm:grid-cols-2">
        <div>
          <label htmlFor="wl-email" className={LABEL}>
            Email
          </label>
          <input
            id="wl-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            defaultValue={v.email}
            aria-invalid={Boolean(errors.email)}
            aria-describedby="wl-email-error"
            className={FIELD}
          />
          <FieldError id="wl-email-error">{errors.email}</FieldError>
        </div>
        <div>
          <label htmlFor="wl-phone" className={LABEL}>
            WhatsApp number
          </label>
          <input
            id="wl-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="0803 000 0000"
            defaultValue={v.phone}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby="wl-phone-error"
            className={FIELD}
          />
          <FieldError id="wl-phone-error">{errors.phone}</FieldError>
        </div>
      </div>

      <div>
        <label htmlFor="wl-profession" className={LABEL}>
          What do you practise?
        </label>
        <select
          id="wl-profession"
          name="profession"
          defaultValue={v.profession ?? ""}
          aria-invalid={Boolean(errors.profession)}
          aria-describedby="wl-profession-error"
          className={FIELD}
        >
          <option value="" disabled>
            Choose one
          </option>
          {PROFESSIONS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
        <FieldError id="wl-profession-error">{errors.profession}</FieldError>
      </div>

      <div>
        <label htmlFor="wl-body" className={LABEL}>
          Professional body
        </label>
        <select
          id="wl-body"
          name="body"
          defaultValue={v.body ?? ""}
          aria-invalid={Boolean(errors.body)}
          aria-describedby="wl-body-error"
          className={FIELD}
        >
          <option value="" disabled>
            Choose one
          </option>
          {WAITLIST_BODIES.map((b) => (
            <option key={b.value} value={b.value}>
              {b.label}
            </option>
          ))}
        </select>
        <FieldError id="wl-body-error">{errors.body}</FieldError>
      </div>

      <div className="grid gap-4.5 sm:grid-cols-2">
        <div>
          <label htmlFor="wl-state" className={LABEL}>
            State
          </label>
          <select
            id="wl-state"
            name="state"
            defaultValue={v.state ?? ""}
            aria-invalid={Boolean(errors.state)}
            aria-describedby="wl-state-error"
            className={FIELD}
          >
            <option value="" disabled>
              Choose one
            </option>
            {NIGERIAN_STATES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <FieldError id="wl-state-error">{errors.state}</FieldError>
        </div>
        <div>
          <label htmlFor="wl-years" className={LABEL}>
            Years in practice
          </label>
          <select
            id="wl-years"
            name="years"
            defaultValue={v.years ?? ""}
            aria-invalid={Boolean(errors.years)}
            aria-describedby="wl-years-error"
            className={FIELD}
          >
            <option value="" disabled>
              Choose one
            </option>
            {YEARS.map((y) => (
              <option key={y.value} value={y.value}>
                {y.label}
              </option>
            ))}
          </select>
          <FieldError id="wl-years-error">{errors.years}</FieldError>
        </div>
      </div>

      <fieldset aria-describedby="wl-mode-error">
        <legend className={LABEL}>How would you see families?</legend>
        <input type="hidden" name="mode" value={mode} />
        <div className="flex flex-wrap gap-2">
          {SESSION_MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              aria-pressed={mode === m.value}
              onClick={() => setMode(m.value)}
              className={cn(
                "h-11 rounded-full border px-4.5 text-sm font-medium transition-[background-color,color,border-color,transform] duration-150 ease-out active:scale-[0.97]",
                mode === m.value
                  ? "border-charcoal bg-charcoal text-canvas-white"
                  : "border-[#d6cbb6] bg-white text-charcoal hover:border-charcoal/40"
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
        <FieldError id="wl-mode-error">{errors.mode}</FieldError>
      </fieldset>

      <div>
        <label htmlFor="wl-ref" className={LABEL}>
          Who told you about Hayven? <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <input
          id="wl-ref"
          name="referredBy"
          placeholder="A colleague, an event, Instagram..."
          defaultValue={v.referredBy}
          className={FIELD}
        />
      </div>

      <div>
        <label className="grid grid-cols-[1.375rem_1fr] items-start gap-2.5 text-sm leading-relaxed text-ink-soft">
          <input
            type="checkbox"
            name="consent"
            aria-invalid={Boolean(errors.consent)}
            aria-describedby="wl-consent-error"
            className="mt-0.5 size-4.5 accent-terracotta"
          />
          <span>
            Hayven can contact me by email and WhatsApp about joining. I can ask to come off the list at any time.{" "}
            <Link href="/privacy" className="font-medium text-terracotta underline-offset-2 hover:underline">
              Privacy policy
            </Link>
          </span>
        </label>
        <FieldError id="wl-consent-error">{errors.consent}</FieldError>
      </div>

      {state.error && (
        <p role="alert" className="text-sm text-error-text">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="h-13 rounded-full bg-terracotta text-[0.97rem] font-semibold text-canvas-white transition-[background-color,transform] duration-150 ease-out hover:bg-rust-dark active:scale-[0.98] disabled:opacity-60"
      >
        {isPending ? "Saving..." : "Join the waiting list"}
      </button>
      <p className="text-center text-sm text-muted-foreground">
        Already invited?{" "}
        <Link href="/signup?role=therapist" className="font-medium text-terracotta hover:text-rust-dark">
          Apply to join Hayven
        </Link>
      </p>
    </form>
  );
}
