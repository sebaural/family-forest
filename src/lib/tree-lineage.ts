/** Who is related to whom, from the tree's relationships: used for highlights, tags and lanes. */
export interface Lineage {
  parentsOf: Map<string, string[]>;
  childrenOf: Map<string, string[]>;
  spousesOf: Map<string, string[]>;
}

interface Link {
  type: "PARENT_CHILD" | "SPOUSE" | "PARTNER" | "DIVORCED";
  fromId: string;
  toId: string;
}

const push = (map: Map<string, string[]>, key: string, value: string) =>
  map.set(key, [...(map.get(key) ?? []), value]);

export function buildLineage(relationships: Link[]): Lineage {
  const lineage: Lineage = { parentsOf: new Map(), childrenOf: new Map(), spousesOf: new Map() };
  for (const rel of relationships) {
    if (rel.type === "PARENT_CHILD") {
      push(lineage.parentsOf, rel.toId, rel.fromId);
      push(lineage.childrenOf, rel.fromId, rel.toId);
    } else {
      push(lineage.spousesOf, rel.fromId, rel.toId);
      push(lineage.spousesOf, rel.toId, rel.fromId);
    }
  }
  return lineage;
}

function walk(start: string, next: Map<string, string[]>): Set<string> {
  const seen = new Set<string>();
  const queue = [...(next.get(start) ?? [])];
  while (queue.length) {
    const id = queue.pop()!;
    if (seen.has(id) || id === start) continue;
    seen.add(id);
    queue.push(...(next.get(id) ?? []));
  }
  return seen;
}

/** Parents, grandparents, … (not the person). */
export const ancestorsOf = (id: string, lineage: Lineage) => walk(id, lineage.parentsOf);

/** Children, grandchildren, … (not the person). */
export const descendantsOf = (id: string, lineage: Lineage) => walk(id, lineage.childrenOf);

/** The person, their parents, spouses and children: the circle shown on a phone in focus mode. */
export function closeFamilyOf(id: string, lineage: Lineage): Set<string> {
  return new Set([
    id,
    ...(lineage.parentsOf.get(id) ?? []),
    ...(lineage.spousesOf.get(id) ?? []),
    ...(lineage.childrenOf.get(id) ?? []),
  ]);
}

/** The person's direct line (ancestors and descendants) plus everyone's spouses on it. */
export function branchOf(id: string, lineage: Lineage): Set<string> {
  const line = new Set([
    id,
    ...Array.from(ancestorsOf(id, lineage)),
    ...Array.from(descendantsOf(id, lineage)),
  ]);
  const withSpouses = new Set(line);
  line.forEach((member) =>
    (lineage.spousesOf.get(member) ?? []).forEach((spouse) => withSpouses.add(spouse)),
  );
  return withSpouses;
}
