"use client";

import { useMemo, useState } from "react";
import { RelationshipDialog } from "@/components/relationships/RelationshipDialog";
import { errorText, mutedText, secondaryButton } from "@/components/ui/styles";
import { memberFullName } from "@/lib/member-format";
import { COUPLE_KINDS, type CoupleKind } from "@/lib/relationship-kind";
import { buildKinship, linkOptions, subjectView } from "@/lib/relationship-rules";
import { getErrorMessage } from "@/lib/trpc-error";
import { trpc } from "@/trpc/client";
import type { Member, Relationship } from "@/trpc/types";

const COUPLE_LABEL: Record<CoupleKind, string> = {
  SPOUSE: "Married to",
  PARTNER: "Partner of",
  DIVORCED: "Divorced from",
};

function relationshipLabel(relationship: Relationship, memberId: string): string {
  if (relationship.type !== "PARENT_CHILD") return COUPLE_LABEL[relationship.type];
  return relationship.fromId === memberId ? "Parent of" : "Child of";
}

interface MemberRelationshipsProps {
  treeId: string;
  member: Member;
  members: Member[];
  /** Anyone with access may add relationships; viewers only between themselves and someone else. */
  canAdd: boolean;
  /** Changing or removing one stays with owners and editors. */
  canRemove: boolean;
}

export function MemberRelationships({
  treeId,
  member,
  members,
  canAdd,
  canRemove,
}: MemberRelationshipsProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const utils = trpc.useUtils();
  const relationships = trpc.relationships.list.useQuery({ treeId });
  const onSuccess = () => {
    void utils.relationships.list.invalidate({ treeId });
    void utils.activity.list.invalidate({ treeId });
  };
  const removeRelationship = trpc.relationships.remove.useMutation({ onSuccess });
  const setType = trpc.relationships.setType.useMutation({ onSuccess });

  const own = (relationships.data ?? []).filter(
    (relationship) => relationship.fromId === member.id || relationship.toId === member.id,
  );
  const memberById = new Map(members.map((other) => [other.id, other]));
  const tree = trpc.trees.get.useQuery({ treeId });
  const me = trpc.users.me.useQuery();
  const myId = me.data?.id;
  // The server applies the same rule: a viewer must be one of the two people.
  const onlySelf = tree.data?.role === "VIEWER" && !(myId && member.userId === myId);
  const others = useMemo(
    () => members.filter((other) => other.id !== member.id && (!onlySelf || (myId && other.userId === myId))),
    [members, member.id, onlySelf, myId],
  );
  const allRelationships = useMemo(() => relationships.data ?? [], [relationships.data]);
  // Only enable the button when at least one member can still be linked.
  const linkable = useMemo(
    () => linkOptions(subjectView(buildKinship(allRelationships), member), others).size > 0,
    [allRelationships, member, others],
  );

  return (
    <section className="space-y-3 border-t border-gray-200 pt-6 dark:border-gray-800">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">Relationships</h3>
        {canAdd && (
          <span
            title={
              onlySelf && !linkable
                ? "You can only add relationships between yourself and someone else."
                : others.length === 0
                ? "Add another member first."
                : !linkable
                  ? "No one else can be linked to this member."
                  : undefined
            }
          >
            <button
              type="button"
              disabled={!linkable || relationships.isPending}
              onClick={() => setDialogOpen(true)}
              className={secondaryButton}
            >
              Add Relationship
            </button>
          </span>
        )}
      </div>

      {relationships.isPending && <p className={mutedText}>Loading relationships…</p>}
      {relationships.error && (
        <p role="alert" className={errorText}>
          {getErrorMessage(relationships.error)}
        </p>
      )}
      {relationships.data && own.length === 0 && (
        <p className={mutedText}>No relationships yet.</p>
      )}
      {setType.error && (
        <p role="alert" className={errorText}>
          {getErrorMessage(setType.error)}
        </p>
      )}
      {removeRelationship.error && (
        <p role="alert" className={errorText}>
          {getErrorMessage(removeRelationship.error)}
        </p>
      )}

      <ul className="space-y-1">
        {own.map((relationship) => {
          const otherId = relationship.fromId === member.id ? relationship.toId : relationship.fromId;
          const other = memberById.get(otherId);
          return (
            <li
              key={relationship.id}
              className="flex items-center justify-between gap-3 rounded px-2 py-1 text-sm hover:bg-gray-50 dark:hover:bg-gray-900"
            >
              <span className="min-w-0 truncate">
                {canRemove && relationship.type !== "PARENT_CHILD" ? (
                  <select
                    aria-label={`Relationship with ${other ? memberFullName(other) : "this member"}`}
                    value={relationship.type}
                    disabled={setType.isPending}
                    onChange={(event) =>
                      setType.mutate({
                        relationshipId: relationship.id,
                        type: event.target.value as CoupleKind,
                      })
                    }
                    className="rounded border border-gray-300 bg-white px-1.5 py-0.5 text-sm text-gray-600 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                  >
                    {COUPLE_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {COUPLE_LABEL[kind]}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className={mutedText}>{relationshipLabel(relationship, member.id)}</span>
                )}{" "}
                {other ? memberFullName(other) : "Loading…"}
              </span>
              {canRemove && (
                <button
                  type="button"
                  aria-label={`Remove relationship with ${other ? memberFullName(other) : "this member"}`}
                  disabled={removeRelationship.isPending}
                  onClick={() => removeRelationship.mutate({ relationshipId: relationship.id })}
                  className="px-2 text-gray-500 hover:text-red-600 disabled:opacity-50"
                >
                  ×
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {canAdd && (
        <RelationshipDialog
          treeId={treeId}
          subject={{ kind: "saved", member }}
          candidates={others}
          relationships={allRelationships}
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
        />
      )}
    </section>
  );
}
