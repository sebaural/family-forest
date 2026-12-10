"use client";

import { BaseEdge, type EdgeProps } from "@xyflow/react";
import type { RelationshipEdgeType } from "@/hooks/useTreeGraph";

const EDGE_STYLE = {
  SPOUSE: { stroke: "var(--line-spouse)", strokeDasharray: "5 4", label: "Spouse" },
  PARTNER: { stroke: "var(--line-partner)", strokeDasharray: "1.5 4", label: "Partner" },
} as const;

/** Two interlocking rings for a marriage; one ring for partners. */
function Rings({ x, y, stroke, double }: { x: number; y: number; stroke: string; double: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={double ? -13 : -9} y={-8} width={double ? 26 : 18} height={16} rx={8} fill="var(--canvas)" />
      {double ? (
        <>
          <circle cx={-3.5} r={5} fill="none" stroke={stroke} strokeWidth={1.6} />
          <circle cx={3.5} r={5} fill="none" stroke={stroke} strokeWidth={1.6} />
        </>
      ) : (
        <circle r={5} fill="none" stroke={stroke} strokeWidth={1.6} />
      )}
    </g>
  );
}

/**
 * Spouse (dashed, two rings) and partner (dotted, one ring) links: a straight
 * line between the facing sides of the two cards. The label is SVG, shown on
 * hover by CSS (.ff-edge-label in globals.css), so it also survives image export.
 */
export function RelationshipEdge({ id, sourceX, sourceY, targetX, targetY, data }: EdgeProps<RelationshipEdgeType>) {
  const kind = data?.kind ?? "SPOUSE";
  const { label, ...base } = EDGE_STYLE[kind];
  const stroke = data?.active ? "var(--line-active)" : base.stroke;
  const midX = (sourceX + targetX) / 2;
  const midY = (sourceY + targetY) / 2;

  return (
    <g style={{ opacity: data?.dimmed ? 0.2 : 1, transition: "opacity 150ms" }}>
      <BaseEdge
        id={id}
        path={`M ${sourceX},${sourceY} L ${targetX},${targetY}`}
        style={{ ...base, stroke, strokeWidth: data?.active ? 2 : 1.5 }}
        interactionWidth={16}
      />
      <Rings x={midX} y={midY} stroke={stroke} double={kind === "SPOUSE"} />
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
