"use client";

import { BaseEdge, useInternalNodes, type EdgeProps, type InternalNode } from "@xyflow/react";
import type { CSSProperties } from "react";
import type { FamilyEdgeType } from "@/hooks/useTreeGraph";
import { NODE_HEIGHT, NODE_WIDTH } from "@/lib/tree-layout";

const PARENT_LINE: CSSProperties = { stroke: "var(--line-parent)", strokeWidth: 1.5 };
const CHILD_LINE: CSSProperties = { stroke: "var(--line-child)", strokeWidth: 1.5 };
const ACTIVE_LINE: CSSProperties = {
  stroke: "var(--line-active)",
  strokeWidth: 2.25,
  filter: "drop-shadow(0 0 3px var(--line-active))",
};
const DOT_RADIUS = 4;

function bottomCentre(node: InternalNode) {
  const { x, y } = node.internals.positionAbsolute;
  return {
    id: node.id,
    x: x + (node.measured.width ?? NODE_WIDTH) / 2,
    y: y + (node.measured.height ?? NODE_HEIGHT),
  };
}

/** A vertical S-curve: leaves and arrives straight up/down, bending halfway. */
function sCurve(x1: number, y1: number, x2: number, y2: number) {
  const midY = (y1 + y2) / 2;
  return `M ${x1},${y1} C ${x1},${midY} ${x2},${midY} ${x2},${y2}`;
}

/**
 * A child's line from its parents' meeting point. The dot sits below the
 * parents' average centre, halfway down to the highest child. Parents' lines
 * (teal) curve into the dot, and one curve (purple) runs from the dot to each
 * child. Lines on the selected person's line glow gold. It follows the cards
 * live, so dragging a parent or child moves the lines too.
 */
export function FamilyEdge({ id, targetX, targetY, data }: EdgeProps<FamilyEdgeType>) {
  const parentIds = data?.parentIds ?? [];
  const childIds = data?.childIds ?? [];
  // Compared shallowly inside the hook, so a fresh array each render is fine.
  const nodes = useInternalNodes([...parentIds, ...childIds]);

  const parentSet = new Set(parentIds);
  const parents = nodes.filter((node) => parentSet.has(node.id)).map(bottomCentre);
  const childTops = nodes
    .filter((node) => !parentSet.has(node.id))
    .map((node) => node.internals.positionAbsolute.y);
  if (parents.length === 0) return null;

  const parentBottom = Math.max(...parents.map((p) => p.y));
  const childTop = childTops.length ? Math.min(...childTops) : targetY;
  const jx = parents.reduce((sum, p) => sum + p.x, 0) / parents.length;
  const jy = childTop > parentBottom ? (parentBottom + childTop) / 2 : parentBottom + 40;
  const activeParents = new Set(data?.activeParentIds ?? []);
  const opacity = data?.dimmed ? 0.2 : 1;

  return (
    <g style={{ opacity, transition: "opacity 150ms" }}>
      <BaseEdge
        id={id}
        path={sCurve(jx, jy + DOT_RADIUS, targetX, targetY)}
        style={data?.active ? ACTIVE_LINE : CHILD_LINE}
      />
      {data?.drawParents && (
        <>
          {parents.map((p, index) => (
            <BaseEdge
              key={p.id}
              id={`${id}:parent:${index}`}
              path={sCurve(p.x, p.y, jx, jy - DOT_RADIUS)}
              style={activeParents.has(p.id) ? ACTIVE_LINE : PARENT_LINE}
            />
          ))}
          <circle
            cx={jx}
            cy={jy}
            r={DOT_RADIUS}
            fill={activeParents.size ? "var(--line-active)" : "var(--line-parent)"}
            stroke="var(--canvas)"
            strokeWidth={1.5}
          />
        </>
      )}
    </g>
  );
}
