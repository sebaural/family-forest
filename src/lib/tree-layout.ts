import dagre from "@dagrejs/dagre";
import type { Edge, Node } from "@xyflow/react";

export const NODE_WIDTH = 152;
export const NODE_HEIGHT = 128;

export interface LayoutOptions {
  rankdir: "TB" | "BT" | "LR" | "RL";
  nodesep: number;
  ranksep: number;
}

/** What the row ordering needs to know about a person. */
export interface LayoutPerson {
  gender: "MALE" | "FEMALE" | null;
  birthTime: number | null;
}

// nodesep leaves room for the rings on spouse lines; ranksep for the curved family lines.
export const DEFAULT_OPTIONS: LayoutOptions = { rankdir: "TB", nodesep: 48, ranksep: 96 };
const UNKNOWN_PERSON: LayoutPerson = { gender: null, birthTime: null };

/**
 * Positions nodes in generations with Dagre. Only `edges` (PARENT_CHILD) shape
 * the hierarchy, but spouses and partners always share a generation: each couple
 * (or chain of remarriages) goes into Dagre as one wide node. Otherwise someone
 * whose only link upwards is their own parent would be ranked by that parent
 * alone, a generation away from their spouse.
 * Then each row is ordered by `orderRows`: siblings stay together, and a spouse
 * who married in sits beside them, husbands on the left and wives on the right.
 * Arched `coupleEdges` (see `isArched`) give way to spouses for the place next to someone.
 */
export function applyDagreLayout<N extends Node>(
  nodes: N[],
  edges: Edge[],
  options: LayoutOptions = DEFAULT_OPTIONS,
  coupleEdges: Edge[] = [],
  personOf: (id: string) => LayoutPerson = () => UNKNOWN_PERSON,
): N[] {
  const ids = new Set(nodes.map((node) => node.id));
  const hierarchyEdges = edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target));
  const couples = coupleEdges.filter((edge) => ids.has(edge.source) && ids.has(edge.target));

  // Couples joined into groups (union-find); a person with no partner is a group of one.
  const root = new Map(nodes.map((node) => [node.id, node.id]));
  const find = (id: string): string => {
    const up = root.get(id)!;
    if (up === id) return id;
    const top = find(up);
    root.set(id, top);
    return top;
  };
  for (const edge of couples) root.set(find(edge.source), find(edge.target));
  const groups = new Map<string, string[]>();
  for (const node of nodes) groups.set(find(node.id), [...(groups.get(find(node.id)) ?? []), node.id]);

  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph(options);
  groups.forEach((members, group) => {
    const width = members.length * NODE_WIDTH + (members.length - 1) * options.nodesep;
    g.setNode(group, { width, height: NODE_HEIGHT });
  });
  for (const edge of hierarchyEdges) {
    const [from, to] = [find(edge.source), find(edge.target)];
    if (from !== to) g.setEdge(from, to);
  }
  dagre.layout(g);

  // Node centres: each group's members spread across its width; orderRows
  // settles their final order.
  const step = NODE_WIDTH + options.nodesep;
  const centres = new Map<string, { x: number; y: number }>();
  groups.forEach((members, group) => {
    const { x, y } = g.node(group);
    members.forEach((id, index) => {
      centres.set(id, { x: x + (index - (members.length - 1) / 2) * step, y });
    });
  });

  // Rows are worked through parents first, so only for top-to-bottom trees.
  if (options.rankdir === "TB") orderRows(centres, hierarchyEdges, couples, personOf, step);

  // React Flow positions by the top-left corner.
  return nodes.map((node) => {
    const centre = centres.get(node.id) ?? { x: 0, y: 0 };
    return { ...node, position: { x: centre.x - NODE_WIDTH / 2, y: centre.y - NODE_HEIGHT / 2 } };
  });
}

/** One person from the row with the spouses who married in, left to right. */
interface Unit {
  ids: string[];
  /** Where it goes among its siblings: 0 left edge, 1 middle, 2 right edge. */
  edge: 0 | 1 | 2;
  birthTime: number | null;
  dagreX: number;
}

/** Siblings (with their married-in spouses), or one person with no parents in the tree. */
interface Block {
  units: Unit[];
  solo: boolean;
  /** Where the block wants to be: under its parents' meeting point. */
  centre: number;
  firstDagreX: number;
  /** A spouse from the neighbouring family's block sits against these ends. */
  leftPin?: Unit;
  rightPin?: Unit;
  prev?: Block;
  next?: Block;
}

/**
 * Re-sets x on each row, top row first, so that:
 *  - children of the same parents form one block, centred under their parents;
 *  - a spouse with no parents in the tree (married in) sits beside their partner:
 *    a husband on the left, a wife on the right, a spouse of unknown gender on the
 *    right. Sisters with a husband go to the block's left end and brothers with a
 *    wife to its right end, so no spouse sits between siblings;
 *  - when both spouses have parents in the tree, the husband's family block goes
 *    directly left of the wife's, him at its right end and her at its left end;
 *  - someone with both a spouse and a partner or ex-spouse has the spouse next to
 *    them, and the other further out (their lines pass over the cards, spouse lines don't);
 *  - siblings are otherwise in birth order.
 * Then people with no parents in the tree move as close above their children as
 * the row allows.
 */
function orderRows(
  centres: Map<string, { x: number; y: number }>,
  hierarchyEdges: Edge[],
  coupleEdges: Edge[],
  personOf: (id: string) => LayoutPerson,
  step: number,
) {
  // Spouses first, so they get the place next to someone before partners and ex-spouses do.
  const isArch = (edge: Edge) => isArched(edge.type);
  const couples = [...coupleEdges.filter((edge) => !isArch(edge)), ...coupleEdges.filter(isArch)];
  const archedPairs = new Set(
    couples.filter(isArch).flatMap(({ source, target }) => [`${source}|${target}`, `${target}|${source}`]),
  );
  const parentsOf = new Map<string, string[]>();
  const childrenOf = new Map<string, string[]>();
  for (const edge of hierarchyEdges) {
    parentsOf.set(edge.target, [...(parentsOf.get(edge.target) ?? []), edge.source]);
    childrenOf.set(edge.source, [...(childrenOf.get(edge.source) ?? []), edge.target]);
  }
  const spousesOf = new Map<string, string[]>();
  for (const edge of couples) {
    spousesOf.set(edge.source, [...(spousesOf.get(edge.source) ?? []), edge.target]);
    spousesOf.set(edge.target, [...(spousesOf.get(edge.target) ?? []), edge.source]);
  }
  const hasParents = (id: string) => (parentsOf.get(id)?.length ?? 0) > 0;
  const dagreX = new Map(Array.from(centres, ([id, centre]) => [id, centre.x]));
  const byDagreX = (a: string, b: string) => dagreX.get(a)! - dagreX.get(b)!;

  const rows = new Map<number, string[]>();
  centres.forEach((centre, id) => rows.set(centre.y, [...(rows.get(centre.y) ?? []), id]));
  const finalX = new Map<string, number>();
  const rowBlocks: Block[][] = [];
  const blockIds = (block: Block) => block.units.flatMap((unit) => unit.ids);

  for (const y of Array.from(rows.keys()).sort((a, b) => a - b)) {
    const row = rows.get(y)!.sort(byDagreX);
    const inRow = new Set(row);
    const spousesInRow = (id: string) => (spousesOf.get(id) ?? []).filter((other) => inRow.has(other));

    // Who married in, and to whom ("host"): first to a spouse from the family,
    // then, for couples where neither has parents, to the leftmost of the two
    // (or to the one who has both a spouse and a partner or ex-spouse, who belongs between them).
    const hostOf = new Map<string, string>();
    const hosting = new Set<string>();
    for (const id of row) {
      if (hasParents(id)) continue;
      const host = spousesInRow(id).find(hasParents);
      if (host) {
        hostOf.set(id, host);
        hosting.add(host);
      }
    }
    const hasBoth = (id: string) => {
      const arched = spousesInRow(id).filter((other) => archedPairs.has(`${id}|${other}`)).length;
      return arched > 0 && arched < spousesInRow(id).length;
    };
    for (const id of [...row.filter(hasBoth), ...row.filter((other) => !hasBoth(other))]) {
      if (hasParents(id) || hostOf.has(id)) continue;
      for (const other of spousesInRow(id)) {
        if (!hasParents(other) && !hostOf.has(other) && !hosting.has(other) && other !== id) {
          hostOf.set(other, id);
          hosting.add(id);
        }
      }
    }

    // Units, grouped into blocks by their set of parents.
    const blocks = new Map<string, Block>();
    const unitOf = new Map<string, Unit>();
    const blockOf = new Map<Unit, Block>();
    for (const id of row) {
      if (hostOf.has(id)) continue;
      const joined = row.filter((other) => hostOf.get(other) === id);
      const distance = (other: string) => (archedPairs.has(`${id}|${other}`) ? 1 : 0);
      const left = joined
        .filter((other) => personOf(other).gender === "MALE")
        .sort((a, b) => distance(b) - distance(a));
      const right = joined
        .filter((other) => personOf(other).gender !== "MALE")
        .sort((a, b) => distance(a) - distance(b));
      const unit: Unit = {
        ids: [...left, id, ...right],
        edge: left.length && !right.length ? 0 : right.length && !left.length ? 2 : 1,
        birthTime: personOf(id).birthTime,
        dagreX: dagreX.get(id)!,
      };
      const parents = parentsOf.get(id);
      const key = parents?.length ? [...parents].sort().join("|") : `solo:${id}`;
      const block = blocks.get(key) ?? {
        units: [],
        solo: !parents?.length,
        centre: 0,
        firstDagreX: Infinity,
      };
      block.units.push(unit);
      blocks.set(key, block);
      unit.ids.forEach((member) => unitOf.set(member, unit));
      blockOf.set(unit, block);
    }
    blocks.forEach((block, key) => {
      const ids = blockIds(block);
      // Centred under the parents' meeting point when they're already placed.
      const parents = block.solo ? [] : key.split("|");
      const parentXs = parents.map((id) => finalX.get(id)).filter((x): x is number => x !== undefined);
      block.centre =
        parentXs.length === parents.length && parents.length
          ? parentXs.reduce((sum, x) => sum + x, 0) / parentXs.length
          : ids.reduce((sum, id) => sum + dagreX.get(id)!, 0) / ids.length;
      block.firstDagreX = Math.min(...ids.map((id) => dagreX.get(id)!));
    });

    // Couples from two different blocks: the husband's block goes left of the wife's.
    for (const edge of couples) {
      const [a, b] = [edge.source, edge.target];
      if (!inRow.has(a) || !inRow.has(b)) continue;
      const [unitA, unitB] = [unitOf.get(a)!, unitOf.get(b)!];
      const [blockA, blockB] = [blockOf.get(unitA)!, blockOf.get(unitB)!];
      if (blockA === blockB) continue;
      const [genderA, genderB] = [personOf(a).gender, personOf(b).gender];
      const aIsHusband =
        genderA === genderB || (!genderA && !genderB)
          ? blockA.centre <= blockB.centre
          : genderA === "MALE" || genderB === "FEMALE";
      const [husband, wife] = aIsHusband ? [blockA, blockB] : [blockB, blockA];
      if (husband.next || husband.rightPin || wife.prev || wife.leftPin) continue;
      // No loops: the wife's chain must not already lead to the husband.
      let walk: Block | undefined = wife;
      while (walk && walk !== husband) walk = walk.next;
      if (walk) continue;
      husband.next = wife;
      wife.prev = husband;
      husband.rightPin = aIsHusband ? unitA : unitB;
      wife.leftPin = aIsHusband ? unitB : unitA;
      // Partners and ex-spouses move to the outer side, so they don't sit between the two.
      if (!isArch(edge)) {
        const [husbandId, wifeId] = aIsHusband ? [a, b] : [b, a];
        const moveOut = (unit: Unit, id: string, side: "left" | "right") => {
          const at = unit.ids.indexOf(id);
          const inner = side === "left" ? unit.ids.slice(at + 1) : unit.ids.slice(0, at);
          const moved = inner.filter((other) => archedPairs.has(`${id}|${other}`));
          const rest = unit.ids.filter((other) => !moved.includes(other));
          unit.ids = side === "left" ? [...moved.reverse(), ...rest] : [...rest, ...moved.reverse()];
        };
        moveOut(husband.rightPin!, husbandId, "left");
        moveOut(wife.leftPin!, wifeId, "right");
      }
    }

    const rank = (block: Block, unit: Unit) =>
      unit === block.leftPin ? -1 : unit === block.rightPin ? 3 : unit.edge;
    blocks.forEach((block) =>
      block.units.sort(
        (a, b) =>
          rank(block, a) - rank(block, b) ||
          (a.birthTime ?? Infinity) - (b.birthTime ?? Infinity) ||
          a.dagreX - b.dagreX,
      ),
    );

    // Linked blocks are packed as one group, centred between their parents.
    const groups = Array.from(blocks.values())
      .filter((block) => !block.prev)
      .map((head) => {
        const chain: Block[] = [];
        for (let block: Block | undefined = head; block; block = block.next) chain.push(block);
        return {
          ids: chain.flatMap(blockIds),
          centre: chain.reduce((sum, block) => sum + block.centre, 0) / chain.length,
          firstDagreX: Math.min(...chain.map((block) => block.firstDagreX)),
        };
      });
    groups.sort((a, b) => a.centre - b.centre || a.firstDagreX - b.firstDagreX);

    // Pack left to right without overlaps.
    let cursor = -Infinity;
    for (const group of groups) {
      let x = Math.max(group.centre - ((group.ids.length - 1) * step) / 2, cursor + step);
      for (const id of group.ids) {
        finalX.set(id, x);
        cursor = x;
        x += step;
      }
    }
    rowBlocks.push(Array.from(blocks.values()));
  }

  // People with no parents in the tree (and their married-in spouses) move to
  // the free spot nearest above their children, when they're off centre.
  for (const blocks of rowBlocks) {
    const rowIds = blocks.flatMap(blockIds);
    for (const block of blocks) {
      const ids = blockIds(block);
      const children = ids.flatMap((id) => childrenOf.get(id) ?? []);
      if (!block.solo || !children.length) continue;
      const mean = (list: string[]) => list.reduce((sum, id) => sum + finalX.get(id)!, 0) / list.length;
      const shift = mean(children) - mean(ids);
      if (Math.abs(shift) <= step / 2) continue;
      const others = rowIds.filter((id) => !ids.includes(id)).map((id) => finalX.get(id)!);
      const free = (offset: number) =>
        ids.every((id) => others.every((x) => Math.abs(finalX.get(id)! + offset - x) >= step - 0.5));
      // The nearest free spot on each side of right above the children.
      const nearest = (direction: 1 | -1) => {
        for (let i = 0; i <= 400; i++) {
          const offset = shift + direction * i * (step / 4);
          if (free(offset)) return offset;
        }
        return null;
      };
      // Lines cross when this block and another sit in the opposite order to their children.
      const childMean = mean(children);
      const crossings = (offset: number) =>
        blocks.filter((other) => {
          if (other === block) return false;
          const otherIds = blockIds(other);
          const otherChildren = otherIds.flatMap((id) => childrenOf.get(id) ?? []);
          if (!otherChildren.length) return false;
          const above = mean(ids) + offset - mean(otherIds);
          return Math.sign(above) !== Math.sign(childMean - mean(otherChildren));
        }).length;
      const candidates = [nearest(1), nearest(-1)].filter((offset): offset is number => offset !== null);
      candidates.sort((a, b) => crossings(a) - crossings(b) || Math.abs(a - shift) - Math.abs(b - shift));
      if (candidates.length) {
        const offset = candidates[0];
        ids.forEach((id) => finalX.set(id, finalX.get(id)! + offset));
      }
    }
  }

  finalX.forEach((x, id) => centres.set(id, { x, y: centres.get(id)!.y }));
}

/** Partner and ex-spouse lines pass over the cards; spouse lines run between them. */
export const isArched = (type: string | undefined) => type === "PARTNER" || type === "DIVORCED";

/** Arch heights above the cards; the space between rows is DEFAULT_OPTIONS.ranksep. */
const ARCH_HEIGHTS = [16, 30, 44];
/** How far from a card's centre an arch meets its top edge: wider arches further in. */
const ARCH_INSETS = [40, 28, 16];
const ARCH_RADIUS = 10;

/**
 * How high each partner or ex-spouse arch goes (0 to 2), so arches over the same cards don't
 * share a line: the shortest stay lowest, and wider ones pass above them.
 * Positions are the cards' (any fixed corner); rows are told apart by y.
 */
export function archLevels(
  pairs: { id: string; source: string; target: string }[],
  positions: Map<string, { x: number; y: number }>,
): Map<string, number> {
  const spans = pairs.flatMap(({ id, source, target }) => {
    const [a, b] = [positions.get(source), positions.get(target)];
    return a && b ? [{ id, y: a.y, left: Math.min(a.x, b.x), right: Math.max(a.x, b.x) }] : [];
  });
  spans.sort((a, b) => a.right - a.left - (b.right - b.left) || a.left - b.left);
  const levels = new Map<string, number>();
  spans.forEach((span, index) => {
    const below = spans
      .slice(0, index)
      .filter((other) => other.y === span.y && other.left < span.right && span.left < other.right)
      .map((other) => levels.get(other.id)!);
    levels.set(span.id, Math.min(Math.max(-1, ...below) + 1, ARCH_HEIGHTS.length - 1));
  });
  return levels;
}

/**
 * A partner or ex-spouse line from the top of one card, over whatever is between, to the top
 * of the other. Takes the cards' top centres; also gives the spot for the ring,
 * which stays above a gap between cards, clear of the lines from parents.
 */
export function coupleArch(
  a: { x: number; y: number },
  b: { x: number; y: number },
  level = 0,
): { path: string; ringX: number; ringY: number } {
  const [left, right] = a.x <= b.x ? [a, b] : [b, a];
  const distance = right.x - left.x;
  // Cards dragged almost above each other: keep the two ends from crossing.
  const inset = Math.min(ARCH_INSETS[level], distance / 4);
  const [x1, x2] = [left.x + inset, right.x - inset];
  const top = Math.min(left.y, right.y) - ARCH_HEIGHTS[level];
  const r = Math.min(ARCH_RADIUS, (x2 - x1) / 2);
  const step = NODE_WIDTH + DEFAULT_OPTIONS.nodesep;
  const steps = Math.round(distance / step);
  // An even number of steps puts the middle over a card, so move to the next gap.
  const overCard = steps > 0 && steps % 2 === 0;
  return {
    path:
      `M ${x1},${left.y} L ${x1},${top + r} Q ${x1},${top} ${x1 + r},${top} ` +
      `L ${x2 - r},${top} Q ${x2},${top} ${x2},${top + r} L ${x2},${right.y}`,
    ringX: (x1 + x2) / 2 + (overCard ? step / 2 : 0),
    ringY: top,
  };
}

/** One generation's band on the canvas, in flow coordinates. */
export interface GenerationLane {
  /** 1 for the top row. */
  generation: number;
  top: number;
  bottom: number;
  memberIds: string[];
}

/**
 * Lanes from laid-out nodes: every generation shares one row (y), and the bands
 * meet halfway between rows. Built from the computed layout, so dragging a card
 * doesn't move the lanes.
 */
export function computeLanes(nodes: Node[], ranksep = DEFAULT_OPTIONS.ranksep): GenerationLane[] {
  const rows = new Map<number, string[]>();
  for (const node of nodes) rows.set(node.position.y, [...(rows.get(node.position.y) ?? []), node.id]);
  return Array.from(rows.keys())
    .sort((a, b) => a - b)
    .map((y, index) => ({
      generation: index + 1,
      top: y - ranksep / 2,
      bottom: y + NODE_HEIGHT + ranksep / 2,
      memberIds: rows.get(y)!,
    }));
}
