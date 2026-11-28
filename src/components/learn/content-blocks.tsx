import { IconAlertCircle, IconBulb, IconDownload, IconStethoscope, IconUsers } from "@tabler/icons-react";

import { cn } from "@/lib/utils";
import { headingAnchors, type Block, type BoxTone } from "@/lib/learning/blocks";
import { KnowledgeCheck } from "./knowledge-check";
import { renderInline } from "./inline";

/**
 * Renders an article or lesson body. Colours come from the theme tokens
 * (charcoal, ink-soft, ivory, ...), so the same markup reads correctly on the
 * light article panel (.learn-paper) and inside the warm-dark care theme.
 * `lead` sets the first paragraph larger, as an article's standfirst.
 */
export function ContentBlocks({ blocks, lead = false }: { blocks: Block[]; lead?: boolean }) {
  const anchors = headingAnchors(blocks);
  let headingIndex = 0;

  return (
    <div className="flex flex-col gap-6 text-base leading-[1.75] text-ink-soft md:text-[1.0625rem]">
      {blocks.map((block, i) => {
        switch (block.type) {
          case "paragraph":
            return lead && i === 0 ? (
              <p key={i} className="font-serif text-xl leading-[1.55] text-charcoal md:text-[1.35rem]">
                {renderInline(block.text)}
              </p>
            ) : (
              <p key={i}>{renderInline(block.text)}</p>
            );

          case "heading": {
            const anchor = anchors[headingIndex++];
            return (
              <h2
                key={i}
                id={anchor.id}
                className="mt-4 scroll-mt-28 font-serif text-2xl leading-tight text-charcoal md:text-[1.75rem]"
              >
                {anchor.text}
              </h2>
            );
          }

          case "list":
            return (
              <ul key={i} className="flex list-disc flex-col gap-2 pl-6 marker:text-terracotta">
                {block.items.map((item, j) => (
                  <li key={j}>{renderInline(item)}</li>
                ))}
              </ul>
            );

          case "steps":
            return (
              <ol key={i} className="flex flex-col gap-3">
                {block.items.map((item, j) => (
                  <li key={j} className="flex items-start gap-4 rounded-2xl bg-ivory/50 px-5 py-4">
                    <span
                      aria-hidden
                      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-terracotta-fill text-sm font-semibold text-white"
                    >
                      {j + 1}
                    </span>
                    <span className="pt-0.5">{renderInline(item)}</span>
                  </li>
                ))}
              </ol>
            );

          case "table":
            return (
              <div
                key={i}
                tabIndex={0}
                role="region"
                aria-label={block.head.join(", ")}
                className="overflow-x-auto rounded-2xl ring-1 ring-border focus-visible:outline-2 focus-visible:outline-terracotta"
              >
                <table className="w-full min-w-[28rem] border-collapse text-left text-[0.9375rem] leading-normal">
                  <thead className="bg-ivory/60 text-charcoal">
                    <tr>
                      {block.head.map((cell, j) => (
                        <th key={j} scope="col" className="px-4 py-3 font-semibold">
                          {renderInline(cell)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, r) => (
                      <tr key={r} className="border-t border-border">
                        {row.map((cell, c) =>
                          c === 0 ? (
                            <th key={c} scope="row" className="px-4 py-3 font-semibold text-charcoal">
                              {renderInline(cell)}
                            </th>
                          ) : (
                            <td key={c} className="px-4 py-3">
                              {renderInline(cell)}
                            </td>
                          )
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );

          case "quote":
            return (
              <figure key={i} className="rounded-2xl bg-ivory/60 px-6 py-5">
                <blockquote className="font-serif text-xl leading-[1.5] text-charcoal">
                  &ldquo;{renderInline(block.text)}&rdquo;
                </blockquote>
                {block.by && <figcaption className="mt-2 text-sm">{block.by}</figcaption>}
              </figure>
            );

          case "box":
            return <Box key={i} tone={block.tone} title={block.title} items={block.items} text={block.text} />;

          case "glossary":
            return (
              <dl key={i} className="grid gap-3 sm:grid-cols-2">
                {block.items.map((item, j) => (
                  <div key={j} className="rounded-xl px-4 py-3 ring-1 ring-border">
                    <dt className="font-semibold text-charcoal">{item.term}</dt>
                    <dd className="mt-1 text-[0.9375rem] leading-normal">{renderInline(item.definition)}</dd>
                  </div>
                ))}
              </dl>
            );

          case "check":
            return <KnowledgeCheck key={i} question={block.question} options={block.options} why={block.why} />;

          case "download": {
            const external = /^https?:\/\//i.test(block.url);
            return (
              <a
                key={i}
                href={block.url}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : { download: "" })}
                className="group flex flex-wrap items-center gap-4 rounded-2xl border-2 border-dashed border-border px-5 py-4 text-charcoal no-underline transition-colors hover:border-terracotta/60"
              >
                <span
                  aria-hidden
                  className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-terracotta-fill text-white"
                >
                  <IconDownload size={20} stroke={1.8} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-semibold">{block.title}</span>
                  {block.note && <span className="text-sm text-ink-soft">{block.note}</span>}
                </span>
                <span className="text-sm font-semibold text-rust-dark group-hover:underline">Download</span>
              </a>
            );
          }
        }
      })}
    </div>
  );
}

const BOX_STYLE: Record<BoxTone, { label: string; className: string; titleClass: string; icon?: typeof IconBulb }> = {
  summary: { label: "The short version", className: "bg-ivory/60", titleClass: "text-rust-dark" },
  // Inverted in both themes: charcoal/canvas-white swap under .care-theme.
  warning: {
    label: "When to talk to someone",
    className: "bg-charcoal text-canvas-white",
    titleClass: "text-canvas-white",
    icon: IconAlertCircle,
  },
  tip: { label: "Tip", className: "bg-success/12", titleClass: "text-success-text", icon: IconBulb },
  pearl: { label: "Clinical pearl", className: "bg-success/12", titleClass: "text-success-text", icon: IconStethoscope },
  case: { label: "Case example", className: "ring-1 ring-border", titleClass: "text-rust-dark", icon: IconUsers },
};

function Box({ tone, title, items, text }: { tone: BoxTone; title?: string; items?: string[]; text?: string }) {
  const style = BOX_STYLE[tone];
  const Icon = style.icon;
  const inverted = tone === "warning";
  return (
    <aside className={cn("flex flex-col gap-3 rounded-2xl px-6 py-5", style.className)}>
      <p className={cn("flex items-center gap-2 text-sm font-semibold tracking-[0.06em] uppercase", style.titleClass)}>
        {Icon && <Icon size={17} stroke={2} aria-hidden />}
        {title ?? style.label}
      </p>
      {items ? (
        <ul className={cn("flex list-disc flex-col gap-1.5 pl-5", inverted ? "text-canvas-white/90" : "text-charcoal")}>
          {items.map((item, j) => (
            <li key={j}>{renderInline(item)}</li>
          ))}
        </ul>
      ) : (
        <p className={inverted ? "text-canvas-white/90" : "text-charcoal"}>{renderInline(text ?? "")}</p>
      )}
    </aside>
  );
}
