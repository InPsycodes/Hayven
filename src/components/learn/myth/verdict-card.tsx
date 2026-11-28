"use client";

import { IconBrandWhatsapp, IconDownload } from "@tabler/icons-react";

import { trackEvent } from "@/lib/analytics/client";
import { ANALYTICS_EVENTS } from "@/lib/analytics/events";
import type { Verdict } from "@/lib/learning/taxonomy";
import { VerdictStamp } from "./verdict-stamp";

/**
 * "The Hayven verdict" at the end of an edition, with the two ways a parent
 * passes it on: a WhatsApp message with the link (whose preview is the
 * generated verdict image), or the image itself to save and post.
 */
export function VerdictCard({
  verdict,
  note,
  shareHref,
  imageHref,
  edition,
}: {
  verdict: Verdict;
  note: string | null;
  shareHref: string;
  imageHref: string;
  edition: number | null;
}) {
  const track = (method: string) =>
    trackEvent(ANALYTICS_EVENTS.mythVerdictShared, { method, ...(edition ? { edition } : {}) });

  return (
    <section
      aria-labelledby="verdict-heading"
      className="flex flex-col gap-5 rounded-3xl bg-care-bg p-7 text-care-ink md:p-9"
    >
      <h2 id="verdict-heading" className="text-xs font-semibold tracking-[0.16em] text-care-ink-faint uppercase">
        The Hayven verdict
      </h2>
      <VerdictStamp verdict={verdict} size="lg" />
      {note && <p className="max-w-2xl font-serif text-xl leading-relaxed md:text-2xl">{note}</p>}
      <div className="flex flex-wrap gap-2.5">
        <a
          href={shareHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => track("whatsapp")}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#25d366] px-5 text-sm font-semibold text-[#0b2e16]"
        >
          <IconBrandWhatsapp size={18} stroke={1.8} aria-hidden />
          Share the verdict on WhatsApp
        </a>
        <a
          href={imageHref}
          download
          onClick={() => track("image")}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-care-line px-5 text-sm font-semibold text-care-ink hover:bg-care-raised"
        >
          <IconDownload size={17} stroke={1.8} aria-hidden />
          Save the image
        </a>
      </div>
    </section>
  );
}
