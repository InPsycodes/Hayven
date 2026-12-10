import { PROFESSIONAL_BODIES } from "@/lib/therapist/professional-bodies";

/** Choices on the /join form. Values match the checks in migration 0120. */

export const PROFESSIONS = [
  { value: "speech", label: "Speech and language therapy" },
  { value: "occupational", label: "Occupational therapy" },
  { value: "physio", label: "Physiotherapy" },
  { value: "psychology", label: "Clinical or child psychology" },
  { value: "educational_psychology", label: "Educational psychology" },
  { value: "behaviour", label: "Behaviour therapy" },
  { value: "counselling", label: "Counselling" },
  { value: "other", label: "Other" },
] as const;

export const WAITLIST_BODIES = [
  ...PROFESSIONAL_BODIES.map((b) => ({
    value: b.value as string,
    label: b.short ? `${b.short}: ${b.label}` : "Other professional body",
    short: (b.short as string | null) ?? "Other body",
  })),
  { value: "not_registered", label: "Not registered yet", short: "Not registered" },
];

export const YEARS = [
  { value: "under_2", label: "Under 2 years" },
  { value: "2_5", label: "2 to 5 years" },
  { value: "6_10", label: "6 to 10 years" },
  { value: "over_10", label: "Over 10 years" },
] as const;

export const SESSION_MODES = [
  { value: "online", label: "Online" },
  { value: "in_person", label: "In person" },
  { value: "both", label: "Both" },
] as const;

export const NIGERIAN_STATES = [
  "Abia", "Abuja (FCT)", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno",
  "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "Gombe", "Imo", "Jigawa", "Kaduna",
  "Kano", "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo",
  "Osun", "Oyo", "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara", "Outside Nigeria",
] as const;

export const WAITLIST_STATUSES = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "invited", label: "Invited" },
  { value: "not_now", label: "Not now" },
] as const;

export type WaitlistStatus = (typeof WAITLIST_STATUSES)[number]["value"];

export function labelFor(list: readonly { value: string; label: string }[], value: string): string {
  return list.find((o) => o.value === value)?.label ?? value;
}

export function isOneOf(list: readonly { value: string }[], value: unknown): value is string {
  return typeof value === "string" && list.some((o) => o.value === value);
}

/**
 * A Nigerian or international number to E.164. "0803 000 0000",
 * "+234 803 000 0000" and "2348030000000" all become "+2348030000000".
 * Returns null for anything that isn't a plausible phone number.
 */
export function normalizePhone(raw: string): string | null {
  const trimmed = raw.trim();
  if (!/^[+\d\s()-]+$/.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, "");
  if (/^0[789]\d{9}$/.test(digits)) return `+234${digits.slice(1)}`;
  if (/^234[789]\d{9}$/.test(digits)) return `+${digits}`;
  if (trimmed.startsWith("+") && /^[1-9]\d{7,14}$/.test(digits)) return `+${digits}`;
  return null;
}

/** "+2348030000000" → "0803 000 0000" for Nigerian numbers; others as stored. */
export function formatPhone(e164: string): string {
  const m = /^\+234(\d{3})(\d{3})(\d{4})$/.exec(e164);
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : e164;
}

/** A wa.me link for a stored E.164 number. */
export function whatsappLink(e164: string, text?: string): string {
  const base = `https://wa.me/${e164.replace(/^\+/, "")}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
