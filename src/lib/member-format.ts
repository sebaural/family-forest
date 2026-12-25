import type { Gender } from "@prisma/client";

// Birth and death dates are calendar dates stored as UTC midnight, so they must
// be read back in UTC: local-time formatting shows 1 Jan 1980 as 1979 in the US.

type MemberName = { firstName: string; lastName: string };

export function memberFullName({ firstName, lastName }: MemberName): string {
  return `${firstName} ${lastName}`.trim();
}

export function memberInitials({ firstName, lastName }: MemberName): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

/** The illustrated picture shown when there is no photo. */
export function defaultAvatar(gender: Gender | null | undefined): string {
  if (gender === "FEMALE") return "/avatars/female.webp";
  if (gender === "MALE") return "/avatars/male.webp";
  return "/avatars/neutral.webp";
}

/** "1952–2021", "b. 1980", "d. 2021", or "" when neither date is known. */
export function formatLifeYears(birthDate: Date | null, deathDate: Date | null): string {
  const birth = birthDate?.getUTCFullYear();
  const death = deathDate?.getUTCFullYear();
  if (birth !== undefined && death !== undefined) return `${birth}–${death}`;
  if (birth !== undefined) return `b. ${birth}`;
  if (death !== undefined) return `d. ${death}`;
  return "";
}

/** Date to the "YYYY-MM-DD" a date input expects; "" when there is no date. */
export function toDateInputValue(date: Date | null): string {
  return date ? date.toISOString().slice(0, 10) : "";
}

/** "YYYY-MM-DD" from a date input to the ISO datetime the API expects. */
export function fromDateInputValue(value: string): string {
  return `${value}T00:00:00.000Z`;
}

/** Whole years from birth to death, or to today for the living; null without a birth date. */
export function ageInYears(birthDate: Date | null, deathDate: Date | null, now = new Date()): number | null {
  if (!birthDate) return null;
  const end = deathDate ?? now;
  let age = end.getUTCFullYear() - birthDate.getUTCFullYear();
  const beforeBirthday =
    end.getUTCMonth() < birthDate.getUTCMonth() ||
    (end.getUTCMonth() === birthDate.getUTCMonth() && end.getUTCDate() < birthDate.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age >= 0 && age < 150 ? age : null;
}

/** "1886–1906 · 20 y", "b. 1990 · 36 y", or just the years when the age isn't known. */
export function formatLifespan(birthDate: Date | null, deathDate: Date | null): string {
  const years = formatLifeYears(birthDate, deathDate);
  const age = ageInYears(birthDate, deathDate);
  return age === null ? years : `${years} · ${age} y`;
}
