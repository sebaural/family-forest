import { memberFullName } from "@/lib/member-format";
import type { RelativeKind } from "@/lib/relationship-kind";
import type { Edge, Kinship, SubjectView } from "@/lib/relationship-rules";

/**
 * Short descriptions that tell same-named members apart, e.g. a grandfather and
 * the grandson named after him: "father of Leonidas Smolin" vs "son of Leonidas Smolin".
 */

type Named = { id: string; firstName: string; middleName: string | null; lastName: string; gender?: "MALE" | "FEMALE" | null };

/** Each member's current spouses and partners, not ex-spouses; Kinship only tracks parents and children. */
export function buildCouples(edges: readonly Edge[]): Map<string, Set<string>> {
  const couples = new Map<string, Set<string>>();
  const add = (a: string, b: string) => {
    const set = couples.get(a);
    if (set) set.add(b);
    else couples.set(a, new Set([b]));
  };
  for (const edge of edges) {
    if (edge.type === "PARENT_CHILD" || edge.type === "DIVORCED") continue;
    add(edge.fromId, edge.toId);
    add(edge.toId, edge.fromId);
  }
  return couples;
}

function byGender(gender: Named["gender"], male: string, female: string, neutral: string): string {
  return gender === "MALE" ? male : gender === "FEMALE" ? female : neutral;
}

function nameList(ids: Iterable<string>, membersById: ReadonlyMap<string, Named>, max: number): string {
  const names = Array.from(ids)
    .map((id) => membersById.get(id))
    .filter((other): other is Named => Boolean(other))
    .map((other) => memberFullName(other));
  if (names.length <= max) return names.join(names.length === 2 ? " & " : ", ");
  return `${names.slice(0, max).join(", ")} +${names.length - max}`;
}

/**
 * Where a member sits in the family: their parents if known ("son of A & B"),
 * else their children ("father of C, D"), else a spouse ("spouse of E"); "" if none.
 */
export function familyContext(
  member: Named,
  kinship: Kinship,
  couples: ReadonlyMap<string, ReadonlySet<string>>,
  membersById: ReadonlyMap<string, Named>,
): string {
  const parents = kinship.parents.get(member.id);
  if (parents?.size) {
    const names = nameList(parents, membersById, 2);
    if (names) return `${byGender(member.gender, "son", "daughter", "child")} of ${names}`;
  }
  const children = kinship.children.get(member.id);
  if (children?.size) {
    const names = nameList(children, membersById, 2);
    if (names) return `${byGender(member.gender, "father", "mother", "parent")} of ${names}`;
  }
  const partners = couples.get(member.id);
  if (partners?.size) {
    const names = nameList(partners, membersById, 1);
    if (names) return `spouse of ${names}`;
  }
  return "";
}

function intersects(a: ReadonlySet<string> | undefined, b: ReadonlySet<string> | undefined): boolean {
  if (!a || !b) return false;
  return Array.from(a).some((id) => b.has(id));
}

/**
 * How a candidate is related to the dialog's subject, for the close relatives the
 * rules still offer (ancestors, descendants and siblings are never offered).
 */
export function relationHint(
  view: SubjectView,
  candidate: Named,
  couples: ReadonlyMap<string, ReadonlySet<string>>,
): string | null {
  const { kinship, subject } = view;
  const id = candidate.id;
  const subjectParents = kinship.parents.get(subject.id);
  const candidateParents = kinship.parents.get(id);
  const subjectPartners = couples.get(subject.id);
  const candidatePartners = couples.get(id);

  if (intersects(candidatePartners, subjectParents)) return "Parent's spouse";
  if (intersects(candidateParents, subjectPartners)) return "Spouse's child";
  if (Array.from(subjectPartners ?? []).some((partner) => kinship.parents.get(partner)?.has(id))) {
    return "Parent-in-law";
  }
  // A parent's sibling, and their children.
  const auntsUncles = new Set<string>();
  for (const parent of Array.from(subjectParents ?? [])) {
    for (const grandparent of Array.from(kinship.parents.get(parent) ?? [])) {
      for (const child of Array.from(kinship.children.get(grandparent) ?? [])) {
        if (!subjectParents?.has(child)) auntsUncles.add(child);
      }
    }
  }
  if (auntsUncles.has(id)) return byGender(candidate.gender, "Uncle", "Aunt", "Aunt/Uncle");
  // A child of one of the subject's siblings.
  if (Array.from(candidateParents ?? []).some((parent) => view.siblings.has(parent))) {
    return byGender(candidate.gender, "Nephew", "Niece", "Niece/Nephew");
  }
  if (intersects(candidateParents, auntsUncles)) return "Cousin";
  return null;
}

/**
 * The relationship a picked member most likely has, to pre-select it: a parent's
 * spouse is usually the other parent, a spouse's child usually one's own child.
 * Null otherwise; guessing from birth dates alone would offer aunts as parents.
 */
export function suggestedKind(hint: string | null, allowed: ReadonlySet<RelativeKind>): RelativeKind | null {
  const likely: RelativeKind | null =
    hint === "Parent's spouse" ? "PARENT" : hint === "Spouse's child" ? "CHILD" : null;
  return likely && allowed.has(likely) ? likely : null;
}
