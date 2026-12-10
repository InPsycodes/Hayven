import { describe, expect, it } from "vitest";

import { formatPhone, isOneOf, normalizePhone, PROFESSIONS, whatsappLink } from "./options";

describe("normalizePhone", () => {
  it("turns local Nigerian numbers into E.164", () => {
    expect(normalizePhone("0803 000 0000")).toBe("+2348030000000");
    expect(normalizePhone("0703-000-0000")).toBe("+2347030000000");
    expect(normalizePhone("08130000000")).toBe("+2348130000000");
  });

  it("accepts +234 and 234 forms", () => {
    expect(normalizePhone("+234 803 000 0000")).toBe("+2348030000000");
    expect(normalizePhone("2348030000000")).toBe("+2348030000000");
  });

  it("accepts other international numbers with a plus", () => {
    expect(normalizePhone("+44 7700 900123")).toBe("+447700900123");
  });

  it("rejects junk", () => {
    expect(normalizePhone("")).toBeNull();
    expect(normalizePhone("12345")).toBeNull();
    expect(normalizePhone("0803 000 000a")).toBeNull();
    expect(normalizePhone("0603 000 0000")).toBeNull();
    expect(normalizePhone("7700900123")).toBeNull();
  });
});

describe("formatPhone and whatsappLink", () => {
  it("formats Nigerian numbers the local way", () => {
    expect(formatPhone("+2348030000000")).toBe("0803 000 0000");
    expect(formatPhone("+447700900123")).toBe("+447700900123");
  });

  it("builds a wa.me link without the plus", () => {
    expect(whatsappLink("+2348030000000")).toBe("https://wa.me/2348030000000");
    expect(whatsappLink("+2348030000000", "Hi there")).toBe("https://wa.me/2348030000000?text=Hi%20there");
  });
});

describe("isOneOf", () => {
  it("only accepts listed values", () => {
    expect(isOneOf(PROFESSIONS, "speech")).toBe(true);
    expect(isOneOf(PROFESSIONS, "astrology")).toBe(false);
    expect(isOneOf(PROFESSIONS, undefined)).toBe(false);
  });
});
