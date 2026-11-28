/**
 * Content blocks for Learning Center articles and therapist lessons.
 *
 * Both tables store `body` as a jsonb array (0057, 0059). It used to hold only
 * paragraph strings; it can now also hold block objects. A paragraph stays a
 * plain string, so every existing row is already valid and nothing needs
 * migrating.
 *
 * Admins write bodies in a small text syntax (see BODY_SYNTAX_HELP), which
 * textToBlocks() turns into blocks on save and blocksToText() turns back into
 * text for editing. Pure functions only: this module runs on the server, in
 * the admin editor, and in tests.
 */

export type BoxTone = "summary" | "warning" | "tip" | "pearl" | "case";

export type Block =
  | { type: "paragraph"; text: string }
  | { type: "heading"; text: string }
  | { type: "list"; items: string[] }
  | { type: "steps"; items: string[] }
  | { type: "table"; head: string[]; rows: string[][] }
  | { type: "quote"; text: string; by?: string }
  | { type: "box"; tone: BoxTone; title?: string; items?: string[]; text?: string }
  | { type: "glossary"; items: { term: string; definition: string }[] }
  | { type: "check"; question: string; options: { text: string; correct: boolean }[]; why?: string }
  | { type: "download"; title: string; url: string; note?: string };

const BOX_TONES: BoxTone[] = ["summary", "warning", "tip", "pearl", "case"];

/** Only same-site paths and http(s) links, so a body can never carry a javascript: URL. */
export function isSafeUrl(url: string): boolean {
  return /^\/(?!\/)/.test(url) || /^https?:\/\//i.test(url);
}

const str = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const strArray = (v: unknown): v is string[] => Array.isArray(v) && v.length > 0 && v.every(str);

/** One stored body element -> a Block, or null if it isn't a shape we render. */
function parseStoredBlock(raw: unknown): Block | null {
  if (typeof raw === "string") return raw.trim() ? { type: "paragraph", text: raw } : null;
  if (!raw || typeof raw !== "object") return null;
  const b = raw as Record<string, unknown>;
  switch (b.type) {
    case "heading":
      return str(b.text) ? { type: "heading", text: b.text } : null;
    case "list":
    case "steps":
      return strArray(b.items) ? { type: b.type, items: b.items } : null;
    case "table": {
      if (!strArray(b.head) || !Array.isArray(b.rows)) return null;
      const rows = b.rows.filter((r): r is string[] => Array.isArray(r) && r.every((c) => typeof c === "string"));
      return { type: "table", head: b.head, rows };
    }
    case "quote":
      return str(b.text) ? { type: "quote", text: b.text, ...(str(b.by) ? { by: b.by } : {}) } : null;
    case "box": {
      if (!BOX_TONES.includes(b.tone as BoxTone)) return null;
      const items = strArray(b.items) ? b.items : undefined;
      const text = str(b.text) ? b.text : undefined;
      if (!items && !text) return null;
      return {
        type: "box",
        tone: b.tone as BoxTone,
        ...(str(b.title) ? { title: b.title } : {}),
        ...(items ? { items } : {}),
        ...(text ? { text } : {}),
      };
    }
    case "glossary": {
      if (!Array.isArray(b.items)) return null;
      const items = b.items.filter(
        (i): i is { term: string; definition: string } =>
          !!i && typeof i === "object" && str((i as Record<string, unknown>).term) && str((i as Record<string, unknown>).definition)
      );
      return items.length ? { type: "glossary", items: items.map(({ term, definition }) => ({ term, definition })) } : null;
    }
    case "check": {
      if (!str(b.question) || !Array.isArray(b.options)) return null;
      const options = b.options.filter(
        (o): o is { text: string; correct: boolean } =>
          !!o && typeof o === "object" && str((o as Record<string, unknown>).text)
      ).map((o) => ({ text: o.text, correct: o.correct === true }));
      if (options.length < 2 || !options.some((o) => o.correct)) return null;
      return { type: "check", question: b.question, options, ...(str(b.why) ? { why: b.why } : {}) };
    }
    case "download":
      return str(b.title) && str(b.url) && isSafeUrl(b.url)
        ? { type: "download", title: b.title, url: b.url, ...(str(b.note) ? { note: b.note } : {}) }
        : null;
    default:
      return null;
  }
}

/** A stored jsonb body -> blocks, silently dropping anything malformed. */
export function parseStoredBody(value: unknown): Block[] {
  if (!Array.isArray(value)) return [];
  return value.map(parseStoredBlock).filter((b): b is Block => b !== null);
}

/** Blocks -> the jsonb shape stored in the database (paragraphs stay plain strings). */
export function blocksToStored(blocks: Block[]): unknown[] {
  return blocks.map((b) => (b.type === "paragraph" ? b.text : b));
}

// ---------------------------------------------------------------------------
// Editor text syntax
// ---------------------------------------------------------------------------

export const BODY_SYNTAX_HELP = `Paragraphs: separate with a blank line. **double stars** make text bold.
## Section heading
- bullet point (one per line)
1. numbered step (one per line)
| Age | Most children | Worth a closer look |   (table: first row is the header)
> A quote from a therapist
> -- Name, role
:::summary            the short-version box (use bullet lines inside)
:::warning Title      "when to talk to someone" box
:::tip Title          practical tip box
:::pearl Title        clinical pearl (therapist lessons)
:::case Title         case example
:::glossary           lines like  Term: definition
:::check Question?    lines  - wrong option,  * right option,  Why: explanation
:::download Title     lines  url: /files/checklist.pdf  and  note: what it is
Close every ::: box with a line that is just  :::`;

/** Splits the text into chunks: fenced ::: boxes, then blank-line-separated runs. */
function chunk(text: string): { fence?: { kind: string; title: string }; lines: string[] }[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const chunks: { fence?: { kind: string; title: string }; lines: string[] }[] = [];
  let current: string[] = [];
  const flush = () => {
    if (current.length) chunks.push({ lines: current });
    current = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const open = /^:::(\w+)\s*(.*)$/.exec(line.trim());
    if (open) {
      flush();
      const inner: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ":::") inner.push(lines[i++]);
      chunks.push({ fence: { kind: open[1].toLowerCase(), title: open[2].trim() }, lines: inner });
      continue;
    }
    if (line.trim() === "") flush();
    else current.push(line.trim());
  }
  flush();
  return chunks;
}

const bullet = (l: string) => /^[-*]\s+/.test(l);
const stripBullet = (l: string) => l.replace(/^[-*]\s+/, "").trim();

function fenceToBlock(kind: string, title: string, rawLines: string[]): Block | null {
  const lines = rawLines.map((l) => l.trim()).filter(Boolean);
  if (BOX_TONES.includes(kind as BoxTone)) {
    const items = lines.every(bullet) ? lines.map(stripBullet) : undefined;
    const text = items ? undefined : lines.join(" ");
    if (!items?.length && !text) return null;
    return {
      type: "box",
      tone: kind as BoxTone,
      ...(title ? { title } : {}),
      ...(items?.length ? { items } : {}),
      ...(text ? { text } : {}),
    };
  }
  if (kind === "glossary") {
    const items = lines
      .map((l) => /^([^:]+):\s*(.+)$/.exec(l))
      .filter((m): m is RegExpExecArray => !!m)
      .map((m) => ({ term: m[1].trim(), definition: m[2].trim() }));
    return items.length ? { type: "glossary", items } : null;
  }
  if (kind === "check") {
    const options = lines
      .filter((l) => /^[-*]\s+/.test(l))
      .map((l) => ({ text: stripBullet(l), correct: l.startsWith("*") }));
    const why = lines.find((l) => /^why:/i.test(l))?.replace(/^why:\s*/i, "");
    if (!title || options.length < 2 || !options.some((o) => o.correct)) return null;
    return { type: "check", question: title, options, ...(why ? { why } : {}) };
  }
  if (kind === "download") {
    const url = lines.find((l) => /^url:/i.test(l))?.replace(/^url:\s*/i, "");
    const note = lines.find((l) => /^note:/i.test(l))?.replace(/^note:\s*/i, "");
    if (!title || !url || !isSafeUrl(url)) return null;
    return { type: "download", title, url, ...(note ? { note } : {}) };
  }
  return null;
}

function runToBlocks(lines: string[]): Block[] {
  if (lines.length === 1 && /^##\s+/.test(lines[0])) {
    return [{ type: "heading", text: lines[0].replace(/^##\s+/, "") }];
  }
  if (lines.every(bullet)) return [{ type: "list", items: lines.map(stripBullet) }];
  if (lines.every((l) => /^\d+[.)]\s+/.test(l))) {
    return [{ type: "steps", items: lines.map((l) => l.replace(/^\d+[.)]\s+/, "").trim()) }];
  }
  if (lines.every((l) => l.startsWith("|"))) {
    const cells = (l: string) => l.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
    const rows = lines.filter((l) => !/^\|[\s|:-]+\|?$/.test(l)).map(cells);
    if (rows.length >= 1) return [{ type: "table", head: rows[0], rows: rows.slice(1) }];
  }
  if (lines.every((l) => l.startsWith(">"))) {
    const content = lines.map((l) => l.replace(/^>\s?/, ""));
    const byLine = content.length > 1 && content[content.length - 1].startsWith("-- ") ? content.pop() : undefined;
    return [{ type: "quote", text: content.join(" ").trim(), ...(byLine ? { by: byLine.slice(3).trim() } : {}) }];
  }
  // A heading line followed directly by text: split it off rather than lose it.
  if (/^##\s+/.test(lines[0])) {
    return [{ type: "heading", text: lines[0].replace(/^##\s+/, "") }, ...runToBlocks(lines.slice(1))];
  }
  return [{ type: "paragraph", text: lines.join(" ") }];
}

/** Editor text -> blocks. Malformed boxes are dropped rather than saved broken. */
export function textToBlocks(text: string): Block[] {
  return chunk(text).flatMap((c) => {
    if (c.fence) {
      const block = fenceToBlock(c.fence.kind, c.fence.title, c.lines);
      return block ? [block] : [];
    }
    return runToBlocks(c.lines);
  });
}

function blockToText(b: Block): string {
  switch (b.type) {
    case "paragraph":
      return b.text;
    case "heading":
      return `## ${b.text}`;
    case "list":
      return b.items.map((i) => `- ${i}`).join("\n");
    case "steps":
      return b.items.map((i, n) => `${n + 1}. ${i}`).join("\n");
    case "table":
      return [b.head, ...b.rows].map((r) => `| ${r.join(" | ")} |`).join("\n");
    case "quote":
      return [`> ${b.text}`, ...(b.by ? [`> -- ${b.by}`] : [])].join("\n");
    case "box": {
      const inner = b.items ? b.items.map((i) => `- ${i}`).join("\n") : (b.text ?? "");
      return `:::${b.tone}${b.title ? ` ${b.title}` : ""}\n${inner}\n:::`;
    }
    case "glossary":
      return `:::glossary\n${b.items.map((i) => `${i.term}: ${i.definition}`).join("\n")}\n:::`;
    case "check":
      return [
        `:::check ${b.question}`,
        ...b.options.map((o) => `${o.correct ? "*" : "-"} ${o.text}`),
        ...(b.why ? [`Why: ${b.why}`] : []),
        ":::",
      ].join("\n");
    case "download":
      return [`:::download ${b.title}`, `url: ${b.url}`, ...(b.note ? [`note: ${b.note}`] : []), ":::"].join("\n");
  }
}

type CheckBlock = Extract<Block, { type: "check" }>;

/**
 * The Myth Debugged "Myth or Fact?" quiz, typed like a check block without
 * the fence: the question on the first line, then "- option" / "* right
 * option" lines and an optional "Why:" line. Empty text means no quiz;
 * malformed text returns null so the editor can say so.
 */
export function quizTextToBlock(text: string): CheckBlock | null {
  const lines = text.replace(/\r\n?/g, "\n").split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return null;
  const [question, ...rest] = lines;
  const block = fenceToBlock("check", question, rest);
  return block?.type === "check" ? block : null;
}

/** The inverse of quizTextToBlock, for loading a saved quiz into the editor. */
export function quizBlockToText(quiz: CheckBlock | null): string {
  if (!quiz) return "";
  return [
    quiz.question,
    ...quiz.options.map((o) => `${o.correct ? "*" : "-"} ${o.text}`),
    ...(quiz.why ? [`Why: ${quiz.why}`] : []),
  ].join("\n");
}

/** Blocks -> editor text, the inverse of textToBlocks. */
export function blocksToText(blocks: Block[]): string {
  return blocks.map(blockToText).join("\n\n");
}

/** Every word a reader sees, for reading-time estimates and search. */
export function blocksPlainText(blocks: Block[]): string {
  return blocks
    .map((b) => {
      switch (b.type) {
        case "paragraph":
        case "heading":
          return b.text;
        case "list":
        case "steps":
          return b.items.join(" ");
        case "table":
          return [...b.head, ...b.rows.flat()].join(" ");
        case "quote":
          return `${b.text} ${b.by ?? ""}`;
        case "box":
          return [b.title, ...(b.items ?? []), b.text].filter(Boolean).join(" ");
        case "glossary":
          return b.items.map((i) => `${i.term} ${i.definition}`).join(" ");
        case "check":
          return [b.question, ...b.options.map((o) => o.text), b.why].filter(Boolean).join(" ");
        case "download":
          return `${b.title} ${b.note ?? ""}`;
      }
    })
    .join(" ")
    .replace(/\*\*/g, "");
}

/** Section headings with stable, unique anchor ids, for the "On this page" list. */
export function headingAnchors(blocks: Block[]): { text: string; id: string }[] {
  const seen = new Map<string, number>();
  return blocks
    .filter((b): b is Extract<Block, { type: "heading" }> => b.type === "heading")
    .map((b) => {
      const base =
        b.text
          .toLowerCase()
          .replace(/\*\*/g, "")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "section";
      const n = seen.get(base) ?? 0;
      seen.set(base, n + 1);
      return { text: b.text.replace(/\*\*/g, ""), id: n ? `${base}-${n + 1}` : base };
    });
}
