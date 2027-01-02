import { memberFullName } from "@/lib/member-format";

type Searchable = {
  firstName: string;
  middleName: string | null;
  lastName: string;
  birthPlace?: string | null;
  birthDate: Date | null;
  deathDate: Date | null;
};

/**
 * Case-insensitive match on the name and birthplace; a number also matches the
 * birth or death year it starts ("18" finds everyone born in the 1800s).
 */
export function memberMatches(member: Searchable, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (memberFullName(member).toLowerCase().includes(q)) return true;
  if (member.birthPlace?.toLowerCase().includes(q)) return true;
  if (/^\d{1,4}$/.test(q)) {
    const years = [member.birthDate, member.deathDate].map((date) => date?.getUTCFullYear().toString());
    return years.some((year) => year?.startsWith(q));
  }
  return false;
}
