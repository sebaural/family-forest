"use client";

import { MarkerType, type Edge, type Node } from "@xyflow/react";
import { useMemo } from "react";
import { useTreeMembers } from "@/hooks/useTreeMembers";
import { formatLifeYears, memberFullName } from "@/lib/member-format";
import { applyDagreLayout, NODE_HEIGHT, NODE_WIDTH } from "@/lib/tree-layout";
import { trpc } from "@/trpc/client";
import type { Member, Relationship } from "@/trpc/types";

export type MemberNodeType = Node<{ member: Member }, "member">;
export type CoupleKind = "SPOUSE" | "PARTNER";
export type RelationshipEdgeType = Edge<{ kind: CoupleKind }, "relationship">;
/**
 * One child's line from its parents' meeting point. The first child's edge of a
 * family also draws the parents' lines into that point and the point itself.
 */
export type FamilyEdgeType = Edge<
  { parentIds: string[]; childIds: string[]; drawParents: boolean },
  "family"
>;
export type TreeEdge = RelationshipEdgeType | FamilyEdgeType | Edge;

/** Colour of the lines from a family's meeting point down to each child. */
export const CHILD_LINE_COLOR = "#bf2dd4a6";

/** Members and relationships as laid-out React Flow nodes and edges. */
export function buildTreeGraph(members: Member[], relationships: Relationship[]) {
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
      markerEnd: { type: MarkerType.ArrowClosed, color: CHILD_LINE_COLOR, width: 8, height: 8 },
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
      data: { member },
      ariaLabel: [memberFullName(member), formatLifeYears(member.birthDate, member.deathDate)]
        .filter(Boolean)
        .join(", "),
    })),
    parentEdges,
    undefined,
    coupleLinks.map((rel) => ({ id: rel.id, source: rel.fromId, target: rel.toId })),
    (id) => {
      const member = memberById.get(id);
      const birthTime = member?.birthDate ? new Date(member.birthDate).getTime() : NaN;
      return { gender: member?.gender ?? null, birthTime: Number.isNaN(birthTime) ? null : birthTime };
    },
  );

  // Couples join side to side, on whichever sides face each other after layout.
  const x = new Map(nodes.map((node) => [node.id, node.position.x]));
  const coupleEdges: RelationshipEdgeType[] = coupleLinks.map((rel) => {
    const leftToRight = (x.get(rel.fromId) ?? 0) <= (x.get(rel.toId) ?? 0);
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

  return { nodes, edges: [...familyEdges, ...coupleEdges] as TreeEdge[] };
}

/**
 * Graph data for the canvas. Layout reruns only when members or relationships
 * change, including after a collaborator's change arrives over Realtime.
 */
export function useTreeGraph(treeId: string) {
  const { members, isLoading, error, refetch } = useTreeMembers(treeId);
  const relationships = trpc.relationships.list.useQuery({ treeId });

  const graph = useMemo(
    () => buildTreeGraph(members, relationships.data ?? []),
    [members, relationships.data],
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
