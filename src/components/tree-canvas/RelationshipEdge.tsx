"use client";

import { BaseEdge, type EdgeProps } from "@xyflow/react";
import type { RelationshipEdgeType } from "@/hooks/useTreeGraph";
import type { CoupleKind } from "@/lib/relationship-kind";
import { coupleArch, isArched } from "@/lib/tree-layout";

const EDGE_STYLE = {
  SPOUSE: { stroke: "var(--line-spouse)", strokeDasharray: "5 4", label: "Spouse" },
  PARTNER: { stroke: "var(--line-partner)", strokeDasharray: undefined, label: "Partner" },
  DIVORCED: { stroke: "var(--line-divorced)", strokeDasharray: "5 4", label: "Divorced" },
} as const;

/** Ring centres: interlocking for a marriage, one ring for partners, apart for a divorce. */
const RINGS: Record<CoupleKind, number[]> = { SPOUSE: [-3.5, 3.5], PARTNER: [0], DIVORCED: [-8, 8] };

function Rings({ x, y, stroke, kind }: { x: number; y: number; stroke: string; kind: CoupleKind }) {
  const centres = RINGS[kind];
  const reach = centres[centres.length - 1] + (kind === "SPOUSE" ? 9.5 : 9);
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-reach} y={-8} width={reach * 2} height={16} rx={8} fill="var(--canvas)" />
      {centres.map((cx) => (
        <circle key={cx} cx={cx} r={5} fill="none" stroke={stroke} strokeWidth={1.6} />
      ))}
      {kind === "DIVORCED" && <path d="M -2,6 L 2,-6" fill="none" stroke={stroke} strokeWidth={1.6} />}
    </g>
  );
}

/**
 * Spouse links (dashed, two rings) are a straight line between the facing sides
 * of the two cards. Partner links (solid, one ring) and ex-spouse links (dashed,
 * two rings apart) are an arch over the top of the cards, so they never blend with a spouse line in the same row. The label is
 * SVG, shown on hover by CSS (.ff-edge-label in globals.css); exports leave it out.
 */
export function RelationshipEdge({ id, sourceX, sourceY, targetX, targetY, data }: EdgeProps<RelationshipEdgeType>) {
  const kind = data?.kind ?? "SPOUSE";
  const { label, ...base } = EDGE_STYLE[kind];
  const stroke = data?.active ? "var(--line-active)" : base.stroke;
  const {
    path,
    ringX: midX,
    ringY: midY,
  } = isArched(kind)
    ? coupleArch({ x: sourceX, y: sourceY }, { x: targetX, y: targetY }, data?.level)
    : {
        path: `M ${sourceX},${sourceY} L ${targetX},${targetY}`,
        ringX: (sourceX + targetX) / 2,
        ringY: (sourceY + targetY) / 2,
      };

  return (
    <g style={{ opacity: data?.dimmed ? 0.2 : 1, transition: "opacity 150ms" }}>
      <BaseEdge
        id={id}
        path={path}
        style={{ ...base, stroke, strokeWidth: data?.active ? 2 : 1.5 }}
        interactionWidth={16}
      />
      <Rings x={midX} y={midY} stroke={stroke} kind={kind} />
      {data?.showLabel !== false && (
        <g className="ff-edge-label" transform={`translate(${midX} ${midY - 20})`}>
          <rect x={-26} y={-10} width={52} height={20} rx={4} fill="var(--card)" stroke={stroke} />
          <text textAnchor="middle" dominantBaseline="central" fontSize={11} fill="var(--foreground)">
            {label}
          </text>
        </g>
      )}
    </g>
  );
}
