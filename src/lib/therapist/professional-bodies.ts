/**
 * Bodies a therapist can register under. `label` is stored as the credential's
 * issuing_body; `short` is what the verified badge shows ("Verified MRTB
 * credentials"). "Other" has no short name, so its badge says "Verified
 * credentials" rather than naming a body we haven't identified.
 *
 * MRTB is the statutory regulator for speech therapy, occupational therapy,
 * physiotherapy and audiology; CPCN for counsellors (Act 2022). Psychology has
 * no statutory council yet, so its professional associations are listed.
 */
export const PROFESSIONAL_BODIES = [
  {
    value: "mrtb",
    label: "Medical Rehabilitation Therapists (Registration) Board of Nigeria",
    short: "MRTB",
    hint: "Speech, occupational and physiotherapy, audiology",
  },
  {
    value: "npa",
    label: "Nigerian Psychological Association",
    short: "NPA",
    hint: "Psychologists",
  },
  {
    value: "nacp",
    label: "Nigerian Association of Clinical Psychologists",
    short: "NACP",
    hint: "Clinical psychologists",
  },
  {
    value: "anep",
    label: "Association of Nigerian Educational Psychologists",
    short: "ANEP",
    hint: "Educational psychologists",
  },
  {
    value: "cpcn",
    label: "Counselling Practitioners Council of Nigeria",
    short: "CPCN",
    hint: "Counsellors",
  },
  {
    value: "other",
    label: "Other (specialty-equivalent body)",
    short: null,
    hint: "If your body isn't listed",
  },
] as const;

export function isProfessionalBody(value: string): boolean {
  return PROFESSIONAL_BODIES.some((b) => b.value === value);
}

export function professionalBodyLabel(value: string): string {
  return PROFESSIONAL_BODIES.find((b) => b.value === value)?.label ?? value;
}

/**
 * The verified badge for a credential's stored issuing_body (a label above).
 * Unknown or "Other" bodies get the plain badge, never letters guessed from
 * the name.
 */
export function verifiedBadgeFor(issuingBody: string | null | undefined): string {
  const short = PROFESSIONAL_BODIES.find((b) => b.label === issuingBody)?.short;
  return short ? `Verified ${short} credentials` : "Verified credentials";
}
