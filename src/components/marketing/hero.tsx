import Image from "next/image";
import Link from "next/link";
import { IconArrowRight, IconArrowDown } from "@tabler/icons-react";

import heroImage from "../../../public/images/hero-family.jpg";

// A soft shadow under the type, on top of the flat darkening, for the
// lighter patches of the photo.
const TEXT_SHADOW = "0 1px 18px rgba(0,0,0,0.35)";

const OUTLINE_BUTTON =
  "inline-flex min-h-[48px] items-center justify-center rounded-full border border-canvas-white/60 px-5 text-[15px] font-semibold text-canvas-white transition-[background-color,transform] duration-150 ease-out hover:bg-canvas-white/10 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/**
 * Landing hero (audit 2026-12-12, option A): the photo full-width under one
 * flat darkening instead of stacked gradients; the quiz is the single
 * terracotta button, since it's what a family can do today; parent and
 * therapist sign-up are quieter outlined buttons. Type sizes hold up on
 * phones (no 10px buttons), and every button is at least 48px tall.
 */
export function Hero() {
  return (
    <section className="relative flex min-h-[90svh] flex-col overflow-hidden sm:min-h-[100svh]">
      <Image
        src={heroImage}
        alt="A parent holding their sleeping baby close at home"
        fill
        priority
        placeholder="blur"
        sizes="100vw"
        className="photo-treatment object-cover object-[68%_18%] sm:object-[center_30%]"
      />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[rgba(26,20,15,0.55)] sm:bg-[rgba(26,20,15,0.5)]" />

      <div className="relative z-10 flex flex-1 flex-col justify-end px-6 pt-28 pb-14 sm:justify-center sm:pt-32 sm:pb-20 lg:px-10">
        <div className="mx-auto w-full max-w-7xl">
          <div className="flex max-w-[40rem] flex-col gap-5 sm:gap-6">
            <h1
              className="font-serif text-[38px] leading-[1.1] tracking-tight text-canvas-white [text-wrap:balance] sm:text-5xl sm:leading-[1.1] lg:text-[4.1rem] lg:leading-[1.08]"
              style={{ textShadow: TEXT_SHADOW }}
            >
              A calmer path to the right care for your child.
            </h1>

            <p
              className="max-w-[34rem] text-[16px] leading-relaxed text-canvas-white/92 sm:text-[18px]"
              style={{ textShadow: TEXT_SHADOW }}
            >
              Hayven connects Nigerian families with verified psychologists and speech, occupational and ABA
              therapists. Start with a 2-minute quiz about your child.
            </p>

            <Link
              href="/needs-assessment"
              className="group mt-1 inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-full bg-terracotta px-7 text-[16px] font-semibold text-white transition-[background-color,transform] duration-150 ease-out hover:bg-rust-dark active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:mt-2 sm:w-fit sm:text-[17px]"
            >
              Take the 2-minute quiz
              <IconArrowRight
                size={18}
                stroke={2}
                aria-hidden
                className="transition-transform duration-150 ease-out group-hover:translate-x-0.5"
              />
            </Link>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <span className="hidden text-[15px] text-canvas-white/90 sm:inline" style={{ textShadow: TEXT_SHADOW }}>
                Know what you need already?
              </span>
              <div className="grid grid-cols-2 gap-2.5 sm:flex sm:gap-3">
                <Link href="/signup?role=parent" className={OUTLINE_BUTTON}>
                  I&apos;m a parent
                </Link>
                <Link href="/signup?role=therapist" className={OUTLINE_BUTTON}>
                  I&apos;m a therapist
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="relative z-10 hidden justify-center px-6 pb-10 sm:flex">
        <a
          href="#specialties"
          aria-label="Scroll to what's next"
          className="flex size-[48px] shrink-0 items-center justify-center rounded-full border border-canvas-white/50 text-canvas-white transition-colors hover:bg-canvas-white/10"
        >
          <IconArrowDown size={18} stroke={1.75} aria-hidden />
        </a>
      </div>
    </section>
  );
}
