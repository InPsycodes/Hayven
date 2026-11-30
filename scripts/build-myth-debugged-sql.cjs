/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script, run with node, not bundled */
// Build docs/ops/load-myth-debugged-01-05.sql from the five Markdown drafts.
// Body and quiz go through the site's own parsers (textToBlocks,
// quizTextToBlock), so the stored jsonb is exactly what the admin editor saves.
// Usage (from the project root): node scripts/build-myth-debugged-sql.cjs
const fs = require("fs");
const path = require("path");

const root = process.argv[2] || process.cwd();
const jiti = require(path.join(root, "node_modules/jiti"))(__filename);
const { textToBlocks, blocksToStored, quizTextToBlock, blocksPlainText } = jiti(path.join(root, "src/lib/learning/blocks.ts"));

const dir = path.join(root, "docs/learning-drafts/myth-debugged");
const FILES = [
  { file: "01-boys-late-talkers.md", slug: "myth-debugged-01-boys-late-talkers", category: "Child Development" },
  { file: "02-spare-the-rod.md", slug: "myth-debugged-02-spare-the-rod", category: "Parents & Caregivers" },
  { file: "03-eye-contact-autism.md", slug: "myth-debugged-03-eye-contact-autism", category: "Autism" },
  { file: "04-cartoons-teach-talking.md", slug: "myth-debugged-04-cartoons-teach-talking", category: "Child Development" },
  { file: "05-outgrow-stammer.md", slug: "myth-debugged-05-outgrow-stammer", category: "Child Development" },
];
const START = { "Understanding development": "development", "Understanding conditions": "conditions", "Activities at home": "activities", "Getting support": "support" };
const STAGE = { Infants: "infant", Toddlers: "toddler", Preschool: "preschool", "School age": "school" };
const VERDICT = { TRUE: "true", FALSE: "false", MISLEADING: "misleading", UNSUPPORTED: "unsupported", "IT DEPENDS": "depends" };

const field = (text, name) => {
  const m = text.match(new RegExp(`^- \\*\\*${name}:\\*\\* (.+)$`, "m"));
  if (!m) throw new Error(`missing field ${name}`);
  return m[1].trim();
};
const section = (text, from, to) => {
  const a = text.indexOf(from);
  const b = text.indexOf(to, a + from.length);
  if (a < 0 || b < 0) throw new Error(`missing section ${from}`);
  return text.slice(a + from.length, b).trim();
};
const dq = (s) => {
  if (s.includes("$myth$")) throw new Error("quote clash");
  return `$myth$${s}$myth$`;
};

const out = [];
const summary = [];
for (const f of FILES) {
  const text = fs.readFileSync(path.join(dir, f.file), "utf8").replace(/\r\n?/g, "\n");

  const title = field(text, "Title");
  const excerpt = field(text, "Excerpt");
  const edition = Number(text.match(/\*\*Edition:\*\* (\d+)/)[1]);
  const vm = field(text, "Verdict").match(/^([A-Z ]+)\. \*(.+)\*$/);
  if (!vm || !VERDICT[vm[1]]) throw new Error(`bad verdict in ${f.file}`);
  const startLabel = text.match(/\*\*Starting point:\*\* ([^·]+?) ·/)[1].trim();
  const stageLabels = text.match(/\*\*Stages:\*\* (.+)$/m)[1].split(",").map((s) => s.trim().replace(/\s*\(.*\)$/, ""));
  const start = START[startLabel];
  const stages = stageLabels.map((s) => STAGE[s]);
  if (!start || stages.some((s) => !s)) throw new Error(`bad start/stages in ${f.file}`);

  // Quiz: "> claim", options (bold = correct), "**After answering:** why".
  const quizSrc = section(text, "## Myth or Fact? (shown before the article)", "## Body");
  const claim = quizSrc.match(/^> (.+)$/m)[1].trim();
  const options = [...quizSrc.matchAll(/^- (.+)$/gm)].map((m) => {
    const bold = m[1].match(/^\*\*(.+?)\*\*/);
    return bold ? `* ${bold[1]}` : `- ${m[1].trim()}`;
  });
  const why = quizSrc.match(/\*\*After answering:\*\* (.+)$/m)[1].trim();
  const quizBlock = quizTextToBlock([claim, ...options, `Why: ${why}`].join("\n"));
  if (!quizBlock || quizBlock.options.filter((o) => o.correct).length !== 1) throw new Error(`bad quiz in ${f.file}`);
  const quiz = { question: quizBlock.question, options: quizBlock.options, why: quizBlock.why };

  // Body: between the first "---" after "## Body" and the closing "---".
  const bodyStart = text.indexOf("---", text.indexOf("## Body")) + 3;
  const bodyEnd = text.indexOf("\n---\n", bodyStart);
  const bodyText = text.slice(bodyStart, bodyEnd).trim();
  if (/\[CHECK/.test(bodyText)) throw new Error(`unresolved CHECK in ${f.file}`);
  if (/—/.test(bodyText + title + excerpt + vm[2] + why)) throw new Error(`em dash in ${f.file}`);
  const blocks = textToBlocks(bodyText);
  const words = blocksPlainText(blocks).split(/\s+/).filter(Boolean).length;

  const sources = section(text, "## Sources\n", "## Social package")
    .split("\n")
    .map((l) => l.replace(/^\d+\.\s*/, "").trim())
    .filter(Boolean);

  summary.push(`--   ${String(edition).padStart(2, "0")}  ${vm[1].padEnd(10)} ${words} words, ${blocks.length} blocks  ${f.slug}`);
  out.push(`insert into public.learning_articles
  (slug, audience, category_id, title, excerpt, body, status, format, edition, verdict, verdict_note, quiz,
   start_point, stages, sources)
values (
  ${dq(f.slug)},
  'parent',
  (select id from public.learning_categories where name = ${dq(f.category)} and audience = 'parent' limit 1),
  ${dq(title)},
  ${dq(excerpt)},
  ${dq(JSON.stringify(blocksToStored(blocks)))}::jsonb,
  'draft',
  'beyond-the-myths',
  ${edition},
  '${VERDICT[vm[1]]}',
  ${dq(vm[2])},
  ${dq(JSON.stringify(quiz))}::jsonb,
  '${start}',
  array[${stages.map((s) => `'${s}'`).join(", ")}]::text[],
  ${dq(JSON.stringify(sources))}::jsonb
)
on conflict (slug) do nothing;`);
}

const sql = `-- Myth Debugged editions 01 to 05, loaded as DRAFTS (not visible to parents).
--
-- Generated from docs/learning-drafts/myth-debugged/*.md through the site's
-- own body and quiz parsers, so each row is exactly what Admin > Learning
-- would save. Safe to run twice: an existing slug is skipped, never
-- overwritten. Changes no other rows.
--
-- After running: open Admin > Learning, check each edition with the preview,
-- and publish it there (the Publish button also refreshes the site's cache
-- and writes the audit log; publishing by SQL would do neither).
--
-- Reviewer fields are deliberately empty. Fill them in from Dr Abike's
-- sign-off in the editor before publishing (style guide, section 10).
--
-- Editions:
${summary.join("\n")}

begin;

${out.join("\n\n")}

commit;

-- Check: should list all five, status draft.
select edition, slug, status, verdict, jsonb_array_length(body) as blocks, category_id is not null as has_category
from public.learning_articles
where format = 'beyond-the-myths'
order by edition;
`;
const target = path.join(root, "docs/ops/load-myth-debugged-01-05.sql");
fs.writeFileSync(target, sql);
console.log(summary.join("\n"));
console.log("wrote", target, sql.length, "chars");
