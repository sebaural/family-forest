"use client";

import { BaseEdge, useInternalNodes, type EdgeProps, type InternalNode } from "@xyflow/react";
import { CHILD_LINE_COLOR, type FamilyEdgeType } from "@/hooks/useTreeGraph";
import { NODE_HEIGHT, NODE_WIDTH } from "@/lib/tree-layout";

const LINE_STYLE = { stroke: "var(--accent)", strokeWidth: 1 };
const CHILD_LINE_STYLE = { stroke: CHILD_LINE_COLOR, strokeWidth: 1 };
const DOT_RADIUS = 3.5;

function bottomCentre(node: InternalNode) {
  const { x, y } = node.internals.positionAbsolute;
  return { x: x + (node.measured.width ?? NODE_WIDTH) / 2, y: y + (node.measured.height ?? NODE_HEIGHT) };
}

/**
 * A child's line from its parents' meeting point: the dot sits below the
 * parents' average centre, halfway down to the highest child. It follows the
 * cards live, so dragging a parent or child moves the lines too. Lines to
 * children have their own colour and an arrowhead.
 */
export function FamilyEdge({ id, targetX, targetY, markerEnd, data }: EdgeProps<FamilyEdgeType>) {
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

  // The child's line starts at the dot's rim and ends in an arrow at the child.
  const length = Math.hypot(targetX - jx, targetY - jy) || 1;
  const startX = jx + ((targetX - jx) / length) * DOT_RADIUS;
  const startY = jy + ((targetY - jy) / length) * DOT_RADIUS;

  return (
    <>
      <BaseEdge
        id={id}
        path={`M ${startX},${startY} L ${targetX},${targetY}`}
        style={CHILD_LINE_STYLE}
        markerEnd={markerEnd}
      />
      {data?.drawParents && (
        <>
          {parents.map((p, index) => (
            <BaseEdge
              key={index}
              id={`${id}:parent:${index}`}
              path={`M ${p.x},${p.y} L ${jx},${jy}`}
              style={LINE_STYLE}
            />
          ))}
          <circle cx={jx} cy={jy} r={DOT_RADIUS} fill="var(--accent)" />
        </>
      )}
    </>
  );
}
