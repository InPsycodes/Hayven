import { describe, expect, it } from "vitest";

import { htmlToPlainText } from "./plain-text";
import { renderNotificationEmail } from "./send";

describe("htmlToPlainText", () => {
  it("keeps paragraphs, line breaks and link addresses", () => {
    const text = htmlToPlainText(
      `<p>Hello Ada,</p><p>Line one<br />Line two</p><a href="https://hayven.com.ng/x?a=1&amp;b=2">Open</a>`
    );
    expect(text).toBe("Hello Ada,\n\nLine one\nLine two\n\nOpen: https://hayven.com.ng/x?a=1&b=2");
  });

  it("decodes entities and drops style blocks", () => {
    expect(htmlToPlainText("<style>p{color:red}</style><p>Tom &amp; Jerry&rsquo;s &#39;fun&#39;</p>")).toBe(
      "Tom & Jerry’s 'fun'"
    );
  });

  it("turns a real notification email into readable text", () => {
    const html = renderNotificationEmail("You're on the waiting list", "First paragraph.\n\nSecond paragraph.", {
      actionUrl: "https://hayven.com.ng/for-therapists",
      actionLabel: "How Hayven works",
      footerNote: "Footer note.",
    });
    const text = htmlToPlainText(html);
    expect(text).toContain("HAYVEN");
    expect(text).toContain("You're on the waiting list\n\nFirst paragraph.\n\nSecond paragraph.");
    expect(text).toContain("How Hayven works: https://hayven.com.ng/for-therapists");
    expect(text).toContain("Hayven · Nigeria pilot · Footer note.");
    expect(text).not.toMatch(/<[a-z]/i);
  });
});
