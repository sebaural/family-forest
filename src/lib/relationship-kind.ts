import type { RelType } from "@prisma/client";

/** A relative's role toward a person: "B is A's PARENT". */
export type RelativeKind = "PARENT" | "CHILD" | "SPOUSE" | "PARTNER" | "DIVORCED";

export const RELATIVE_KINDS: readonly RelativeKind[] = ["PARENT", "CHILD", "SPOUSE", "PARTNER", "DIVORCED"];

/** The kinds that join a couple, past or present. */
export type CoupleKind = Exclude<RelType, "PARENT_CHILD">;
export const COUPLE_KINDS = ["SPOUSE", "PARTNER", "DIVORCED"] as const satisfies readonly CoupleKind[];

export const RELATIVE_LABEL: Record<RelativeKind, string> = {
  PARENT: "Parent",
  CHILD: "Child",
  SPOUSE: "Spouse",
  PARTNER: "Partner",
  DIVORCED: "Ex-spouse (divorced)",
};

export const RELATIVE_NOUN: Record<RelativeKind, string> = {
  PARENT: "parent",
  CHILD: "child",
  SPOUSE: "spouse",
  PARTNER: "partner",
  DIVORCED: "ex-spouse",
};

/** If B is A's parent, A is B's child. Spouse, partner and ex-spouse are symmetric. */
export function inverseKind(kind: RelativeKind): RelativeKind {
  return kind === "PARENT" ? "CHILD" : kind === "CHILD" ? "PARENT" : kind;
}

/**
 * The stored edge for "relativeId is personId's `kind`". A PARENT_CHILD edge
 * always runs parent → child; the other edges run person → relative.
 */
export function relativeEdge(
  kind: RelativeKind,
  personId: string,
  relativeId: string,
): { type: RelType; fromId: string; toId: string } {
  switch (kind) {
    case "PARENT":
      return { type: "PARENT_CHILD", fromId: relativeId, toId: personId };
    case "CHILD":
      return { type: "PARENT_CHILD", fromId: personId, toId: relativeId };
    default:
      return { type: kind, fromId: personId, toId: relativeId };
  }
}
