"use client";

import { useViewport } from "@xyflow/react";
import type { GenerationLane } from "@/lib/tree-layout";
import type { Member } from "@/trpc/types";

/** Wide enough that the bands look endless at any sensible zoom. */
const BAND_REACH = 20000;

const RELATIVE_NAMES: Record<number, string> = {
  [-3]: "Great-grandparents",
  [-2]: "Grandparents",
  [-1]: "Parents & Aunts/Uncles",
  0: "Siblings & Cousins",
  1: "Children",
  2: "Grandchildren",
  3: "Great-grandchildren",
};

function relativeName(offset: number): string {
  if (RELATIVE_NAMES[offset]) return RELATIVE_NAMES[offset];
  const greats = Math.abs(offset) - 2;
  return `${greats}× great-grand${offset < 0 ? "parents" : "children"}`;
}

/** "1850s" from the median birth year of the lane, or null when nobody has a birth date. */
function eraOf(memberIds: string[], memberById: Map<string, Member>): string | null {
  const years = memberIds
    .map((id) => memberById.get(id)?.birthDate?.getUTCFullYear())
    .filter((year): year is number => year !== undefined)
    .sort((a, b) => a - b);
  if (!years.length) return null;
  const median = years[Math.floor((years.length - 1) / 2)];
  return `${Math.floor(median / 10) * 10}s`;
}

export interface LaneLabel {
  generation: number;
  title: string;
  era: string | null;
}

export function laneLabels(
  lanes: GenerationLane[],
  members: Member[],
  focusGeneration: number | null,
): LaneLabel[] {
  const memberById = new Map(members.map((member) => [member.id, member]));
  return lanes.map((lane) => ({
    generation: lane.generation,
    title:
      focusGeneration === null
        ? `Generation ${lane.generation}`
        : `Gen ${lane.generation} · ${relativeName(lane.generation - focusGeneration)}`,
    era: eraOf(lane.memberIds, memberById),
  }));
}

/**
 * Alternating bands behind each generation's row. They sit with the dotted
 * background, under the edges and cards, and follow the pan and zoom.
 */
export function GenerationBands({ lanes }: { lanes: GenerationLane[] }) {
  const { x, y, zoom } = useViewport();
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-[1] overflow-hidden">
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{ transform: `translate(${x}px, ${y}px) scale(${zoom})` }}
      >
        {lanes.map((lane, index) => (
          <div
            key={lane.generation}
            className="absolute"
            style={{
              left: -BAND_REACH,
              top: lane.top,
              width: BAND_REACH * 2,
              height: lane.bottom - lane.top,
              background: index % 2 ? "var(--lane-alt)" : "var(--lane)",
              borderTop: index === 0 ? undefined : "1px solid var(--card-border)",
            }}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * The time axis: a label per generation, pinned to the canvas's left edge but
 * following the lanes up and down as the graph pans and zooms.
 */
export function GenerationAxis({ lanes, labels }: { lanes: GenerationLane[]; labels: LaneLabel[] }) {
  const { y, zoom } = useViewport();
  const rows = lanes
    .map((lane, index) => ({ lane, label: labels[index], top: lane.top * zoom + y }))
    .filter(({ lane }) => lane.bottom * zoom + y > 0);
  if (!rows.length) return null;
  const first = Math.max(rows[0].top + 14, 0);
  const last = rows[rows.length - 1].top + 14;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-y-0 left-0 z-[4] w-56 overflow-hidden max-md:hidden"
    >
      {last > first && (
        <div
          className="absolute left-4 w-px bg-[color:var(--card-border)]"
          style={{ top: first, height: Math.max(last - first, 0) }}
        />
      )}
      {rows.map(({ lane, label, top }) => (
        <div
          key={lane.generation}
          className="absolute left-[11px] flex items-start gap-2"
          style={{ top: Math.max(top + 9, 8), opacity: top + 9 < 8 ? 0.6 : 1 }}
        >
          <span className="mt-0.5 h-[11px] w-[11px] shrink-0 rounded-full border-2 border-[color:var(--canvas)] bg-[color:var(--muted)]" />
          <span className="text-[11px] leading-tight">
            <span className="block font-semibold uppercase tracking-wide text-[color:var(--foreground)]">
              {label?.title}
            </span>
            {label?.era && <span className="text-[color:var(--muted)]">({label.era})</span>}
          </span>
        </div>
      ))}
    </div>
  );
}
