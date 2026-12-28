import { describe, it, expect } from "vitest";

import {
  canAcceptWithRole,
  generateInviteToken,
  hashInviteToken,
  inviteKind,
  isPlausibleEmail,
  looksLikeInviteToken,
  normaliseEmail,
  passwordProblem,
  roleForNewAccount,
} from "./invite-rules";

describe("invite tokens", () => {
  it("are URL-safe, unguessable and pass the format check", () => {
    const a = generateInviteToken();
    const b = generateInviteToken();
    expect(a).not.toEqual(b);
    expect(looksLikeInviteToken(a)).toBe(true);
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("are stored only as a stable sha256 hash", () => {
    const t = generateInviteToken();
    expect(hashInviteToken(t)).toEqual(hashInviteToken(t));
    expect(hashInviteToken(t)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashInviteToken(t)).not.toContain(t);
  });

  it("reject junk before it reaches the database", () => {
    expect(looksLikeInviteToken("")).toBe(false);
    expect(looksLikeInviteToken("abc")).toBe(false);
    expect(looksLikeInviteToken("a".repeat(42) + "/")).toBe(false);
  });
});

describe("who can accept which invite", () => {
  it("lets only therapist accounts join as therapists or supervisors", () => {
    expect(canAcceptWithRole("therapist", "therapist").ok).toBe(true);
    expect(canAcceptWithRole("supervisor", "therapist").ok).toBe(true);
    for (const role of ["parent", "clinic", "admin", "supervisor"] as const) {
      expect(canAcceptWithRole("therapist", role).ok).toBe(false);
      expect(canAcceptWithRole("supervisor", role).ok).toBe(false);
    }
  });

  it("lets therapists and clinic managers own a clinic, never parents or admins", () => {
    expect(canAcceptWithRole("owner", "therapist").ok).toBe(true);
    expect(canAcceptWithRole("owner", "clinic").ok).toBe(true);
    expect(canAcceptWithRole("owner", "parent").ok).toBe(false);
    expect(canAcceptWithRole("owner", "admin").ok).toBe(false);
  });

  it("makes new owners clinic accounts and everyone else therapists", () => {
    expect(roleForNewAccount("owner")).toBe("clinic");
    expect(roleForNewAccount("therapist")).toBe("therapist");
    expect(roleForNewAccount("supervisor")).toBe("therapist");
  });

  it("reads the invite's kind, owner first", () => {
    expect(inviteKind({ is_owner: true, is_supervisor: true })).toBe("owner");
    expect(inviteKind({ is_owner: false, is_supervisor: true })).toBe("supervisor");
    expect(inviteKind({ is_owner: false, is_supervisor: false })).toBe("therapist");
  });
});

describe("form checks", () => {
  it("normalises and checks emails", () => {
    expect(normaliseEmail("  Ada@Example.COM ")).toBe("ada@example.com");
    expect(isPlausibleEmail("ada@example.com")).toBe(true);
    expect(isPlausibleEmail("ada@example")).toBe(false);
    expect(isPlausibleEmail("ada example.com")).toBe(false);
  });

  it("matches the project's password policy", () => {
    expect(passwordProblem("short1A")).not.toBeNull();
    expect(passwordProblem("alllowercase1")).not.toBeNull();
    expect(passwordProblem("NoDigitsHere")).not.toBeNull();
    expect(passwordProblem("Good1password")).toBeNull();
  });
});
