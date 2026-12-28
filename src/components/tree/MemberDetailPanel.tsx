"use client";

import { Fragment, useEffect, useState } from "react";
import { MemberPanel } from "@/components/members/MemberPanel";
import { MemberAvatar } from "@/components/tree/MemberList";
import { secondaryButton } from "@/components/ui/styles";
import { formatLifespan, memberFullName } from "@/lib/member-format";
import { COUPLE_KINDS, type CoupleKind } from "@/lib/relationship-kind";
import { buildLineage } from "@/lib/tree-lineage";
import { lifeStatus } from "@/lib/tree-view-options";
import { trpc } from "@/trpc/client";
import type { Member } from "@/trpc/types";

const dayFormat = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** Full date when it's a real day; stored dates are UTC midnight. */
function formatDay(date: Date | null): string | null {
  return date ? dayFormat.format(date) : null;
}

const COUPLE_ROW: Record<CoupleKind, string> = {
  SPOUSE: "Spouse",
  PARTNER: "Partner",
  DIVORCED: "Divorced from",
};

function PersonChips({
  ids,
  memberById,
  onSelect,
}: {
  ids: string[];
  memberById: Map<string, Member>;
  onSelect: (memberId: string) => void;
}) {
  const people = ids.map((id) => memberById.get(id)).filter((member): member is Member => Boolean(member));
  if (!people.length) return <span className="text-[color:var(--muted)]">—</span>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {people.map((person) => (
        <button
          key={person.id}
          type="button"
          onClick={() => onSelect(person.id)}
          className="rounded-full bg-gray-500/10 px-2 py-0.5 text-xs font-medium hover:bg-emerald-500/15 hover:text-emerald-700 dark:hover:text-emerald-300"
        >
          {memberFullName(person)}
        </button>
      ))}
    </span>
  );
}

export interface MemberDetailProps {
  treeId: string;
  member: Member;
  members: Member[];
  canEdit: boolean;
  photoUploadsEnabled: boolean;
  onClose: () => void;
  /** Jump to a relative named in the summary. */
  onSelectMember: (memberId: string) => void;
}

/**
 * Quick view of a member: dates, spouses, partners and ex-spouses, parents
 * and children, with Edit Profile switching to the full form. Shared by the docked desktop panel and
 * the mobile bottom sheet.
 */
export function MemberDetailBody({
  treeId,
  member,
  members,
  canEdit,
  photoUploadsEnabled,
  onClose,
  onSelectMember,
}: MemberDetailProps) {
  const [editing, setEditing] = useState(false);
  const relationships = trpc.relationships.list.useQuery({ treeId });
  // Another member opened: back to the summary.
  useEffect(() => setEditing(false), [member.id]);

  if (editing) {
    return (
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="text-sm text-emerald-700 hover:underline dark:text-emerald-400"
        >
          ← Back to summary
        </button>
        <MemberPanel
          key={member.id}
          treeId={treeId}
          photoUploadsEnabled={photoUploadsEnabled}
          member={member}
          members={members}
          canEdit={canEdit}
          onClose={onClose}
          hideTitle
        />
      </div>
    );
  }

  const lineage = buildLineage(relationships.data ?? []);
  // A row per kind of couple link; "Spouse —" when there are none.
  const couples = COUPLE_KINDS.map((kind) => ({
    kind,
    ids: (relationships.data ?? [])
      .filter((rel) => rel.type === kind && (rel.fromId === member.id || rel.toId === member.id))
      .map((rel) => (rel.fromId === member.id ? rel.toId : rel.fromId)),
  }));
  const coupleRows = couples.some(({ ids }) => ids.length)
    ? couples.filter(({ ids }) => ids.length)
    : couples.filter(({ kind }) => kind === "SPOUSE");
  const memberById = new Map(members.map((person) => [person.id, person]));
  const status = lifeStatus(member);
  const birth = [formatDay(member.birthDate), member.birthPlace].filter(Boolean).join(" · ");
  const children = lineage.childrenOf.get(member.id) ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <MemberAvatar member={member} size="md" />
        <div className="min-w-0">
          <p className="break-words font-semibold leading-tight">{memberFullName(member)}</p>
          <p className="text-sm text-[color:var(--muted)]">
            {formatLifespan(member.birthDate, member.deathDate) || "Dates unknown"}
            {status && ` · ${status === "living" ? "Living" : "Deceased"}`}
          </p>
        </div>
      </div>

      <dl className="grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-2.5 text-sm">
        <dt className="text-[color:var(--muted)]">Birth</dt>
        <dd>{birth || "—"}</dd>
        {member.deathDate && (
          <>
            <dt className="text-[color:var(--muted)]">Death</dt>
            <dd>{formatDay(member.deathDate)}</dd>
          </>
        )}
        {coupleRows.map(({ kind, ids }) => (
          <Fragment key={kind}>
            <dt className="text-[color:var(--muted)]">{COUPLE_ROW[kind]}</dt>
            <dd>
              <PersonChips ids={ids} memberById={memberById} onSelect={onSelectMember} />
            </dd>
          </Fragment>
        ))}
        <dt className="text-[color:var(--muted)]">Parents</dt>
        <dd>
          <PersonChips
            ids={lineage.parentsOf.get(member.id) ?? []}
            memberById={memberById}
            onSelect={onSelectMember}
          />
        </dd>
        <dt className="text-[color:var(--muted)]">
          {children.length} {children.length === 1 ? "Child" : "Children"}
        </dt>
        <dd>
          <PersonChips ids={children} memberById={memberById} onSelect={onSelectMember} />
        </dd>
      </dl>

      {member.bio && <p className="whitespace-pre-line text-sm">{member.bio}</p>}

      <button type="button" onClick={() => setEditing(true)} className={secondaryButton}>
        {canEdit ? "✎ Edit Profile" : "All details"}
      </button>
    </div>
  );
}

/** Desktop: a column docked to the right of the canvas, which stays usable. */
export function MemberDetailPanel(props: MemberDetailProps) {
  const { onClose } = props;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <aside
      aria-label={`${memberFullName(props.member)} details`}
      className="ff-panel-in relative w-[360px] shrink-0 overflow-y-auto border-l border-[color:var(--card-border)] bg-background p-5"
    >
      <button
        type="button"
        aria-label="Close details"
        onClick={onClose}
        className="absolute right-3 top-3 rounded px-2 py-1 text-lg leading-none text-[color:var(--muted)] hover:bg-gray-500/15 hover:text-[color:var(--foreground)]"
      >
        ×
      </button>
      <MemberDetailBody {...props} />
    </aside>
  );
}
