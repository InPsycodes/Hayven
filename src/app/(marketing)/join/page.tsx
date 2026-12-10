import type { Metadata } from "next";
import Image from "next/image";

import { canonicalFor } from "@/lib/seo/metadata";
import { COMMISSION_RATE } from "@/lib/payouts/commission";
import { TherapistWaitlistForm } from "@/components/marketing/therapist-waitlist-form";
import heroImage from "../../../../public/images/for-therapists-hero.jpg";

const THERAPIST_SHARE = Math.round((1 - COMMISSION_RATE) * 100);

export const metadata: Metadata = {
  title: "Join the therapist waiting list | Hayven",
  description:
    "Be one of the first therapists families meet on Hayven. Join the waiting list and we'll invite you when your place opens.",
  alternates: canonicalFor("/join"),
};

const STEPS = [
  { title: "Join the list.", body: "It takes about two minutes. No documents yet." },
  {
    title: "We invite you.",
    body: "When your group opens, we send you a link by email and a message on WhatsApp.",
  },
  {
    title: "Apply and get verified.",
    body: "You upload your licence and insurance, we confirm your membership, and then families can find you.",
  },
];

export default function JoinWaitlistPage() {
  return (
    <div className="bg-[#f3ede2]">
      {/* One column on phones (intro, form, then the rest) so a therapist arriving
          from a WhatsApp link reaches the form first; two columns from lg. */}
      <div className="mx-auto grid max-w-[1200px] items-start gap-x-12 gap-y-8 px-5 pt-28 pb-20 sm:px-6 sm:pt-32 lg:grid-cols-[minmax(0,1fr)_minmax(0,500px)]">
        <div className="flex min-w-0 flex-col gap-4 lg:col-start-1 lg:row-start-1">
            <span className="self-start rounded-full bg-terracotta/12 px-3.5 py-1.5 text-xs font-semibold tracking-[0.12em] text-rust-dark uppercase">
              Therapist waiting list
            </span>
            <h1 className="font-heading text-[2.1rem] leading-[1.08] font-medium text-balance text-charcoal sm:text-[2.6rem] lg:text-[3.1rem]">
              Be one of the first therapists families meet on Hayven.
            </h1>
            <p className="max-w-[54ch] text-[1.05rem] leading-relaxed text-ink-soft">
              We are bringing therapists on in small groups so every one is checked properly before families see
              them. Join the list and we will invite you as soon as your place opens.
            </p>
        </div>

        <section className="relative min-w-0 rounded-3xl bg-canvas-white p-6 shadow-[0_24px_60px_-36px_rgba(60,40,20,0.35)] sm:p-8 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <TherapistWaitlistForm />
        </section>

        <div className="flex min-w-0 flex-col gap-7 lg:col-start-1 lg:row-start-2">
          <div className="flex flex-col gap-3">
            <div className="relative aspect-[16/9] overflow-hidden rounded-[22px] bg-ivory">
              <Image
                src={heroImage}
                alt="A therapist joining a video session from home"
                fill
                priority
                placeholder="blur"
                sizes="(min-width: 1024px) 640px, 100vw"
                className="object-cover object-[center_22%]"
              />
            </div>
            <ul className="flex flex-wrap gap-2">
              {[
                `You keep ${THERAPIST_SHARE}% of every session`,
                "Paid out every Monday",
                "You set your price",
              ].map((point) => (
                <li
                  key={point}
                  className="rounded-full border border-ivory bg-canvas-white px-3.5 py-2 text-sm font-semibold text-charcoal"
                >
                  {point}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="mb-3 font-heading text-[1.4rem] text-charcoal">What happens next</h2>
            <ol className="flex flex-col gap-3.5">
              {STEPS.map((step, i) => (
                <li key={step.title} className="grid grid-cols-[2.25rem_1fr] items-start gap-3">
                  <span className="flex size-8 items-center justify-center rounded-full bg-charcoal text-[0.8rem] font-semibold text-canvas-white">
                    {i + 1}
                  </span>
                  <span className="text-[0.97rem] leading-relaxed text-ink-soft">
                    <strong className="font-semibold text-charcoal">{step.title}</strong> {step.body}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
