import { describe, it, expect } from "vitest";

import {
  blocksPlainText,
  blocksToStored,
  blocksToText,
  headingAnchors,
  isSafeUrl,
  parseStoredBody,
  quizBlockToText,
  quizTextToBlock,
  textToBlocks,
  type Block,
} from "./blocks";

const SAMPLE = `Every child's language grows on its own timeline.

:::summary
- A slower start is common.
- Losing words is always worth a conversation.
:::

## What's typical by age

| By about | Most children | Worth a closer look |
| 18 months | A handful of words | No words |
| 2 years | Two-word phrases | Few words |

:::warning Don't wait if you notice
- They had words and stopped using them
:::

1. **Narrate your day.** Simple words, said often.
2. **Wait a little longer.** Count to five.

> Two languages at home don't cause a speech delay.
> -- A speech and language therapist

:::glossary
Expressive language: the words your child uses
Receptive language: how much your child understands
:::

:::check What is the likely function?
- Getting attention
* Escaping a demand
Why: The demand was removed after the behaviour.
:::

:::download Milestone checklist
url: /files/milestones.pdf
note: Print it and bring it along.
:::`;

describe("textToBlocks", () => {
  const blocks = textToBlocks(SAMPLE);

  it("recognises every block type in order", () => {
    expect(blocks.map((b) => b.type)).toEqual([
      "paragraph",
      "box",
      "heading",
      "table",
      "box",
      "steps",
      "quote",
      "glossary",
      "check",
      "download",
    ]);
  });

  it("reads table headers, quotes, checks and downloads correctly", () => {
    expect(blocks[3]).toEqual({
      type: "table",
      head: ["By about", "Most children", "Worth a closer look"],
      rows: [
        ["18 months", "A handful of words", "No words"],
        ["2 years", "Two-word phrases", "Few words"],
      ],
    });
    expect(blocks[6]).toEqual({
      type: "quote",
      text: "Two languages at home don't cause a speech delay.",
      by: "A speech and language therapist",
    });
    expect(blocks[8]).toEqual({
      type: "check",
      question: "What is the likely function?",
      options: [
        { text: "Getting attention", correct: false },
        { text: "Escaping a demand", correct: true },
      ],
      why: "The demand was removed after the behaviour.",
    });
    expect(blocks[9]).toEqual({
      type: "download",
      title: "Milestone checklist",
      url: "/files/milestones.pdf",
      note: "Print it and bring it along.",
    });
  });

  it("keeps old plain-paragraph bodies exactly as they were", () => {
    expect(textToBlocks("First paragraph.\n\nSecond\nparagraph.")).toEqual([
      { type: "paragraph", text: "First paragraph." },
      { type: "paragraph", text: "Second paragraph." },
    ]);
  });

  it("drops a check with no right answer and a download with an unsafe link", () => {
    expect(textToBlocks(":::check Q?\n- a\n- b\n:::")).toEqual([]);
    expect(textToBlocks(":::download Bad\nurl: javascript:alert(1)\n:::")).toEqual([]);
  });

  it("splits a heading typed directly above its paragraph", () => {
    expect(textToBlocks("## Title\nBody text.")).toEqual([
      { type: "heading", text: "Title" },
      { type: "paragraph", text: "Body text." },
    ]);
  });
});

describe("round trip", () => {
  it("text -> blocks -> text -> blocks is stable", () => {
    const once = textToBlocks(SAMPLE);
    expect(textToBlocks(blocksToText(once))).toEqual(once);
  });

  it("stored jsonb -> blocks -> stored keeps paragraphs as plain strings", () => {
    const stored = blocksToStored(textToBlocks(SAMPLE));
    expect(stored[0]).toBe("Every child's language grows on its own timeline.");
    expect(parseStoredBody(stored)).toEqual(textToBlocks(SAMPLE));
  });
});

describe("parseStoredBody", () => {
  it("accepts legacy string[] bodies", () => {
    expect(parseStoredBody(["One.", "Two."])).toEqual([
      { type: "paragraph", text: "One." },
      { type: "paragraph", text: "Two." },
    ]);
  });

  it("drops malformed or unknown elements instead of failing", () => {
    expect(
      parseStoredBody([
        "Kept.",
        { type: "heading" },
        { type: "nope", text: "x" },
        { type: "download", title: "x", url: "javascript:alert(1)" },
        42,
        null,
      ])
    ).toEqual([{ type: "paragraph", text: "Kept." }]);
  });

  it("returns nothing for a non-array", () => {
    expect(parseStoredBody(null)).toEqual([]);
    expect(parseStoredBody("text")).toEqual([]);
  });
});

describe("Myth or Fact? quiz text", () => {
  const text = "Boys just talk later.\n- It's a fact\n* It's a myth\n- Not sure\nWhy: Averages don't describe one child.";

  it("reads the question, options, right answer and explanation", () => {
    expect(quizTextToBlock(text)).toEqual({
      type: "check",
      question: "Boys just talk later.",
      options: [
        { text: "It's a fact", correct: false },
        { text: "It's a myth", correct: true },
        { text: "Not sure", correct: false },
      ],
      why: "Averages don't describe one child.",
    });
  });

  it("round-trips, and rejects a quiz with no right answer", () => {
    expect(quizBlockToText(quizTextToBlock(text))).toBe(text);
    expect(quizTextToBlock("Q?\n- a\n- b")).toBeNull();
    expect(quizTextToBlock("   ")).toBeNull();
  });
});

describe("helpers", () => {
  it("only allows same-site paths and http(s) links", () => {
    expect(isSafeUrl("/files/a.pdf")).toBe(true);
    expect(isSafeUrl("https://hayven.com.ng/a.pdf")).toBe(true);
    expect(isSafeUrl("//evil.example/a.pdf")).toBe(false);
    expect(isSafeUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeUrl("data:text/html,x")).toBe(false);
  });

  it("gives headings unique anchors", () => {
    const blocks: Block[] = [
      { type: "heading", text: "Try this at home" },
      { type: "heading", text: "Try **this** at home" },
    ];
    expect(headingAnchors(blocks)).toEqual([
      { text: "Try this at home", id: "try-this-at-home" },
      { text: "Try this at home", id: "try-this-at-home-2" },
    ]);
  });

  it("counts the words inside every block, without bold markers", () => {
    const text = blocksPlainText(textToBlocks(SAMPLE));
    expect(text).toContain("Narrate your day.");
    expect(text).toContain("Expressive language");
    expect(text).not.toContain("**");
  });
});
