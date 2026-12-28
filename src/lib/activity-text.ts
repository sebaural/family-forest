import type { RelType } from "@prisma/client";
import { formatLifeYears, memberFullName } from "@/lib/member-format";

// Wording of activity entries, shared by the server and the live demo.

export type MemberLabel = {
  firstName: string;
  lastName: string;
  birthDate?: Date | null;
  deathDate?: Date | null;
};

/** "Jane Doe (1942–2018)", or just "Jane Doe" without known dates. */
export function memberLabel(member: MemberLabel, withYears = false): string {
  const name = memberFullName(member);
  if (!withYears) return name;
  const years = formatLifeYears(member.birthDate ?? null, member.deathDate ?? null);
  return years ? `${name} (${years})` : name;
}

/** "Jane Doe as parent of Bob Doe" / "Jane Doe and Bob Doe as spouses". */
export function relationshipPhrase(type: RelType, from: MemberLabel, to: MemberLabel): string {
  if (type === "PARENT_CHILD") return `${memberLabel(from)} as parent of ${memberLabel(to)}`;
  const kind = type === "SPOUSE" ? "spouses" : "partners";
  return `${memberLabel(from)} and ${memberLabel(to)} as ${kind}`;
}

export const RELATIONSHIP_NOUN: Record<RelType, string> = {
  PARENT_CHILD: "parent link",
  SPOUSE: "spouse link",
  PARTNER: "partner link",
};
