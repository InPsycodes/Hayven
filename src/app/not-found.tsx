import type { Metadata } from "next";
import Link from "next/link";
import { IconArrowRight } from "@tabler/icons-react";

import { BrandMark } from "@/components/shared/brand-mark";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

const LINKS = [
  { href: "/needs-assessment", label: "Take the 2-minute quiz", primary: true },
  { href: "/learn", label: "Browse the Learning Center", primary: false },
  { href: "/", label: "Go to the home page", primary: false },
];

/**
 * Shown for any URL that doesn't exist, and for notFound() calls. Sits
 * outside the marketing layout, so it carries its own logo and ways back
 * instead of the nav and footer.
 */
export default function NotFound() {
  return (
    <main
      id="main"
      className="flex min-h-dvh flex-col bg-[#f3ede2] px-6 py-8 text-charcoal sm:px-10"
    >
      <Link href="/" aria-label="Hayven home" className="w-fit">
        <BrandMark dark={false} />
      </Link>

      <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col justify-center gap-5 py-16">
        <h1 className="font-heading text-[2.2rem] leading-[1.1] font-medium text-balance sm:text-5xl">
          We couldn&apos;t find that page.
        </h1>
        <p className="text-[1.05rem] leading-relaxed text-ink-soft">
          The link may be old, or the address may have a typo. Here are a few places to pick up from.
        </p>
        <ul className="mt-2 flex flex-col gap-3">
          {LINKS.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className={
                  link.primary
                    ? "inline-flex min-h-12 items-center gap-2 rounded-full bg-terracotta px-6 text-[0.95rem] font-semibold text-canvas-white transition-[background-color,transform] duration-150 ease-out hover:bg-rust-dark active:scale-[0.98]"
                    : "inline-flex min-h-11 items-center gap-2 text-[0.95rem] font-medium text-rust-dark underline-offset-4 hover:underline"
                }
              >
                {link.label}
                <IconArrowRight size={16} stroke={2} aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-ink-soft">
          Still stuck? Email{" "}
          <a href="mailto:hayvenmind@gmail.com" className="font-medium text-rust-dark underline-offset-4 hover:underline">
            hayvenmind@gmail.com
          </a>
          .
        </p>
      </div>
    </main>
  );
}
