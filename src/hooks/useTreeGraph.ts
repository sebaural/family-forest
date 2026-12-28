"use client";

import type { Edge, Node } from "@xyflow/react";
import { useMemo } from "react";
import { useTreeMembers } from "@/hooks/useTreeMembers";
import { formatLifeYears, memberFullName } from "@/lib/member-format";
import type { CoupleKind } from "@/lib/relationship-kind";
import {
  applyDagreLayout,
  archLevels,
  computeLanes,
  isArched,
  NODE_HEIGHT,
  NODE_WIDTH,
} from "@/lib/tree-layout";
import { buildLineage, descendantsOf, type Lineage } from "@/lib/tree-lineage";
import { trpc } from "@/trpc/client";
import type { Member, Relationship } from "@/trpc/types";

/** How a card looks right now: set by the canvas from selection, search and view options. */
export type MemberNodeDecor = {
  status?: "living" | "deceased" | null;
  directAncestor?: boolean;
  /** On the selected person's line (ancestors or descendants). */
  highlighted?: boolean;
  /** Outside the search results or the focused branch. */
  dimmed?: boolean;
  /** A search result. */
  match?: boolean;
  showDates?: boolean;
  showPhotos?: boolean;
  showPlaces?: boolean;
  /** Opens the add-relative/edit menu at a screen point (editors). */
  onMenu?: (member: Member, x: number, y: number) => void;
  /** Number of descendants a collapse would hide (0: nothing to collapse). */
  descendantCount?: number;
  collapsed?: boolean;
  onToggleCollapse?: (memberId: string) => void;
};
export type MemberNodeType = Node<{ member: Member; generation: number } & MemberNodeDecor, "member">;
export type RelationshipEdgeType = Edge<
  {
    kind: CoupleKind;
    /** How high a partner or ex-spouse line passes over the cards (0 to 2). */
    level?: number;
    active?: boolean;
    dimmed?: boolean;
    showLabel?: boolean;
  },
  "relationship"
>;
/**
 * One child's line from its parents' meeting point. The first child's edge of a
 * family also draws the parents' lines into that point and the point itself.
 */
export type FamilyEdgeType = Edge<
  {
    parentIds: string[];
    childIds: string[];
    drawParents: boolean;
    /** This child's line is on the selected person's line. */
    active?: boolean;
    /** Parents whose line into the meeting point is on the selected person's line. */
    activeParentIds?: string[];
    dimmed?: boolean;
  },
  "family"
>;
export type TreeEdge = RelationshipEdgeType | FamilyEdgeType | Edge;

/**
 * Who a collapse hides: every descendant of each collapsed person, plus spouses
 * who married in (no parents in the tree) once everyone they're married to is hidden.
 */
export function hiddenByCollapse(collapsed: Iterable<string>, lineage: Lineage): Set<string> {
  const hidden = new Set<string>();
  for (const id of Array.from(collapsed)) descendantsOf(id, lineage).forEach((member) => hidden.add(member));
  let changed = true;
  while (changed) {
    changed = false;
    lineage.spousesOf.forEach((spouses, id) => {
      if (hidden.has(id) || (lineage.parentsOf.get(id)?.length ?? 0) > 0) return;
      if (spouses.every((spouse) => hidden.has(spouse))) {
        hidden.add(id);
        changed = true;
      }
    });
  }
  return hidden;
}

/** Members and relationships as laid-out React Flow nodes and edges. */
export function buildTreeGraph(
  allMembers: Member[],
  relationships: Relationship[],
  collapsed: ReadonlySet<string> = new Set(),
) {
  const lineage = buildLineage(relationships);
  const hidden = hiddenByCollapse(collapsed, lineage);
  const members = allMembers.filter((member) => !hidden.has(member.id));
  const ids = new Set(members.map((member) => member.id));
  const memberById = new Map(members.map((member) => [member.id, member]));
  // Members still loading (paged) can be missing; skip their edges until they arrive.
  const links = relationships.filter((rel) => ids.has(rel.fromId) && ids.has(rel.toId));

  // Parent → child pairs shape the layout's generations; they aren't drawn.
  const parentEdges: Edge[] = links
    .filter((rel) => rel.type === "PARENT_CHILD")
    .map((rel) => ({ id: rel.id, source: rel.fromId, target: rel.toId }));

  // Children grouped by their set of parents: each group is drawn as the
  // parents' lines meeting at one point, then one line from there per child.
  const parentsOf = new Map<string, string[]>();
  for (const edge of parentEdges) {
    parentsOf.set(edge.target, [...(parentsOf.get(edge.target) ?? []), edge.source]);
  }
  const families = new Map<string, { parentIds: string[]; childIds: string[] }>();
  parentsOf.forEach((parents, childId) => {
    const parentIds = [...parents].sort();
    const key = parentIds.join("|");
    const family = families.get(key) ?? { parentIds, childIds: [] };
    family.childIds.push(childId);
    families.set(key, family);
  });
  const familyEdges: FamilyEdgeType[] = Array.from(families).flatMap(([key, { parentIds, childIds }]) =>
    childIds.map((childId, index) => ({
      id: `family:${key}:${childId}`,
      source: parentIds[0],
      target: childId,
      sourceHandle: "bottom",
      targetHandle: "top",
      type: "family",
      data: { parentIds, childIds, drawParents: index === 0 },
    })),
  );

  const coupleLinks = links.filter(
    (rel): rel is Relationship & { type: CoupleKind } => rel.type !== "PARENT_CHILD",
  );

  const nodes = applyDagreLayout<MemberNodeType>(
    members.map((member) => ({
      id: member.id,
      type: "member",
      position: { x: 0, y: 0 },
      // Known size up front, so fitView works before the nodes are measured.
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
      data: { member, generation: 0 },
      ariaLabel: [memberFullName(member), formatLifeYears(member.birthDate, member.deathDate)]
        .filter(Boolean)
        .join(", "),
    })),
    parentEdges,
    undefined,
    coupleLinks.map((rel) => ({ id: rel.id, source: rel.fromId, target: rel.toId, type: rel.type })),
    (id) => {
      const member = memberById.get(id);
      const birthTime = member?.birthDate ? new Date(member.birthDate).getTime() : NaN;
      return { gender: member?.gender ?? null, birthTime: Number.isNaN(birthTime) ? null : birthTime };
    },
  );

  // Spouses join side to side, on whichever sides face each other after layout;
  // partners and ex-spouses join over the top of the cards.
  const positions = new Map(nodes.map((node) => [node.id, node.position]));
  const levels = archLevels(
    coupleLinks
      .filter((rel) => isArched(rel.type))
      .map((rel) => ({ id: rel.id, source: rel.fromId, target: rel.toId })),
    positions,
  );
  const coupleEdges: RelationshipEdgeType[] = coupleLinks.map((rel) => {
    if (isArched(rel.type)) {
      return {
        id: rel.id,
        source: rel.fromId,
        target: rel.toId,
        sourceHandle: "top",
        targetHandle: "top",
        type: "relationship",
        data: { kind: rel.type, level: levels.get(rel.id) ?? 0 },
      };
    }
    const leftToRight = (positions.get(rel.fromId)?.x ?? 0) <= (positions.get(rel.toId)?.x ?? 0);
    return {
      id: rel.id,
      source: rel.fromId,
      target: rel.toId,
      sourceHandle: leftToRight ? "right" : "left",
      targetHandle: leftToRight ? "left" : "right",
      type: "relationship",
      data: { kind: rel.type },
    };
  });

  const lanes = computeLanes(nodes);
  const generationOf = new Map(lanes.flatMap((lane) => lane.memberIds.map((id) => [id, lane.generation])));
  const laidOut = nodes.map((node) => ({
    ...node,
    data: { ...node.data, generation: generationOf.get(node.id) ?? 0 },
  }));

  return { nodes: laidOut, edges: [...familyEdges, ...coupleEdges] as TreeEdge[], lanes, lineage };
}

/**
 * Graph data for the canvas. Layout reruns only when members or relationships
 * change, including after a collaborator's change arrives over Realtime.
 */
export function useTreeGraph(treeId: string, collapsed?: ReadonlySet<string>) {
  const { members, isLoading, error, refetch } = useTreeMembers(treeId);
  const relationships = trpc.relationships.list.useQuery({ treeId });

  const graph = useMemo(
    () => buildTreeGraph(members, relationships.data ?? [], collapsed),
    [members, relationships.data, collapsed],
  );

  return {
    ...graph,
    members,
    isLoading: isLoading || relationships.isPending,
    error: error ?? relationships.error,
    refetch: () => {
      void refetch();
      void relationships.refetch();
    },
  };
}
