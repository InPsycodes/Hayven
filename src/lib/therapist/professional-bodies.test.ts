import { describe, expect, it } from "vitest";

import { isProfessionalBody, professionalBodyLabel, verifiedBadgeFor } from "./professional-bodies";

describe("verifiedBadgeFor", () => {
  it("names a listed body by its short name", () => {
    expect(verifiedBadgeFor(professionalBodyLabel("mrtb"))).toBe("Verified MRTB credentials");
    expect(verifiedBadgeFor(professionalBodyLabel("nacp"))).toBe("Verified NACP credentials");
  });

  it("never guesses letters for Other, unknown or missing bodies", () => {
    expect(verifiedBadgeFor(professionalBodyLabel("other"))).toBe("Verified credentials");
    expect(verifiedBadgeFor("Some Body Not On The List")).toBe("Verified credentials");
    expect(verifiedBadgeFor(null)).toBe("Verified credentials");
  });

  it("never claims good standing", () => {
    for (const v of ["mrtb", "npa", "nacp", "anep", "cpcn", "other"]) {
      expect(verifiedBadgeFor(professionalBodyLabel(v))).not.toMatch(/standing/i);
    }
  });
});

describe("isProfessionalBody", () => {
  it("accepts only values on the list", () => {
    expect(isProfessionalBody("mrtb")).toBe(true);
    expect(isProfessionalBody("other")).toBe(true);
    expect(isProfessionalBody("Medical Rehabilitation Therapists (Registration) Board of Nigeria")).toBe(false);
    expect(isProfessionalBody("")).toBe(false);
  });
});
