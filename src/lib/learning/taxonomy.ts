/**
 * The two ways /learn organises parent articles besides topic: where a
 * parent is starting from, and their child's developmental stage. The
 * values match the check constraints in 0115_learning_article_metadata.sql.
 */

export const START_POINTS = [
  { value: "development", label: "Understanding development", blurb: "Milestones, growth and early signs." },
  { value: "conditions", label: "Understanding conditions", blurb: "Autism, ADHD, dyslexia and more." },
  { value: "activities", label: "Activities at home", blurb: "Practical exercises and play." },
  { value: "support", label: "Finding professional support", blurb: "Assessments, therapy and care." },
] as const;

export const STAGES = [
  { value: "infant", label: "Infants", range: "0–12 months", blurb: "Smiling, babbling, rolling, first bonds." },
  { value: "toddler", label: "Toddlers", range: "1–3 years", blurb: "First words, walking, play and big feelings." },
  { value: "preschool", label: "Preschool", range: "3–5 years", blurb: "Sentences, friendships, getting ready for school." },
  { value: "school", label: "School age", range: "6–12 years", blurb: "Reading, focus, learning and confidence." },
] as const;

/** The five editorial formats (style guide section 4); values match 0116's check constraint. */
export const FORMATS = [
  { value: "parents-perspective", label: "The Parent's Perspective" },
  { value: "psychology", label: "The Psychology Behind It" },
  { value: "try-at-home", label: "Try This at Home" },
  { value: "ask-the-expert", label: "Ask the Expert" },
  { value: "beyond-the-myths", label: "Myth Debugged" },
] as const;

/** The value of the format that makes an article a Myth Debugged edition. */
export const MYTH_FORMAT = "beyond-the-myths";

/** The five fixed Myth Debugged verdicts; values match 0119's check constraint. Never add a sixth. */
export const VERDICTS = [
  { value: "true", label: "TRUE", meaning: "Broadly supported by reliable evidence." },
  { value: "false", label: "FALSE", meaning: "Contradicted by reliable evidence." },
  { value: "misleading", label: "MISLEADING", meaning: "Some truth, but important context is missing." },
  { value: "unsupported", label: "UNSUPPORTED", meaning: "Not enough credible evidence either way." },
  { value: "depends", label: "IT DEPENDS", meaning: "The answer depends on the age, situation or child." },
] as const;

export type Verdict = (typeof VERDICTS)[number]["value"];

export function isVerdict(v: unknown): v is Verdict {
  return VERDICTS.some((x) => x.value === v);
}

export type LearnStartPoint = (typeof START_POINTS)[number]["value"];
export type LearnStage = (typeof STAGES)[number]["value"];
export type LearnFormat = (typeof FORMATS)[number]["value"];

export function isFormat(v: unknown): v is LearnFormat {
  return FORMATS.some((f) => f.value === v);
}

export function formatLabel(v: LearnFormat): string {
  return FORMATS.find((f) => f.value === v)!.label;
}

export function isStartPoint(v: unknown): v is LearnStartPoint {
  return START_POINTS.some((p) => p.value === v);
}

export function isStage(v: unknown): v is LearnStage {
  return STAGES.some((s) => s.value === v);
}

export function startPointLabel(v: LearnStartPoint): string {
  return START_POINTS.find((p) => p.value === v)!.label;
}

export function stageLabel(v: LearnStage): string {
  const s = STAGES.find((x) => x.value === v)!;
  return `${s.label} (${s.range})`;
}
