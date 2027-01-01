"use client";

import { Fragment } from "react";
import { MemberAccessRole } from "@/components/members/MemberAccessRole";
import { MemberPanel } from "@/components/members/MemberPanel";
import { MemberRelationships } from "@/components/relationships/MemberRelationships";
import { ProfileForm } from "@/components/settings/ProfileSettings";
import { MemberAvatar } from "@/components/tree/MemberList";
import { Dialog } from "@/components/ui/Dialog";
import { mutedText, primaryButton } from "@/components/ui/styles";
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

const GENDER_LABEL = { MALE: "Male", FEMALE: "Female" } as const;

const term = "text-[color:var(--muted)]";
const rows = "grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-2.5 text-sm";

interface MemberInfoProps {
  treeId: string;
  member: Member;
  members: Member[];
  /** Jump to a relative named in the summary. */
  onSelectMember: (memberId: string) => void;
  /** Omitted when the viewer may not edit this member. */
  onEdit?: () => void;
}

/** Everything about a member, read-only: the family summary, then all other details. */
function MemberInfo({ treeId, member, members, onSelectMember, onEdit }: MemberInfoProps) {
  const relationships = trpc.relationships.list.useQuery({ treeId });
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <MemberAvatar member={member} size="lg" />
        <p className={`min-w-0 flex-1 text-sm ${term}`}>
          {formatLifespan(member.birthDate, member.deathDate) || "Dates unknown"}
          {status && ` · ${status === "living" ? "Living" : "Deceased"}`}
        </p>
        {onEdit && (
          <button type="button" onClick={onEdit} className={primaryButton}>
            <span aria-hidden>✎</span> Edit
          </button>
        )}
      </div>

      <section className="space-y-3">
        <h3 className="font-semibold">Summary</h3>
        <dl className={rows}>
          <dt className={term}>Birth</dt>
          <dd>{birth || "—"}</dd>
          {member.deathDate && (
            <>
              <dt className={term}>Death</dt>
              <dd>{formatDay(member.deathDate)}</dd>
            </>
          )}
          {coupleRows.map(({ kind, ids }) => (
            <Fragment key={kind}>
              <dt className={term}>{COUPLE_ROW[kind]}</dt>
              <dd>
                <PersonChips ids={ids} memberById={memberById} onSelect={onSelectMember} />
              </dd>
            </Fragment>
          ))}
          <dt className={term}>Parents</dt>
          <dd>
            <PersonChips
              ids={lineage.parentsOf.get(member.id) ?? []}
              memberById={memberById}
              onSelect={onSelectMember}
            />
          </dd>
          <dt className={term}>
            {children.length} {children.length === 1 ? "Child" : "Children"}
          </dt>
          <dd>
            <PersonChips ids={children} memberById={memberById} onSelect={onSelectMember} />
          </dd>
        </dl>
      </section>

      <section className="space-y-3 border-t border-gray-200 pt-6 dark:border-gray-800">
        <h3 className="font-semibold">All details</h3>
        <MemberAccessRole treeId={treeId} member={member} readOnly />
        <dl className={rows}>
          <dt className={term}>Gender</dt>
          <dd>{member.gender ? GENDER_LABEL[member.gender] : "—"}</dd>
          <dt className={term}>Birthplace</dt>
          <dd>{member.birthPlace || "—"}</dd>
          <dt className={term}>Bio</dt>
          <dd className="min-w-0 whitespace-pre-line break-words">{member.bio || "—"}</dd>
        </dl>
      </section>

      <MemberRelationships treeId={treeId} member={member} members={members} canAdd canRemove={false} />
    </div>
  );
}

export type MemberDialogMode = "view" | "edit";

interface MemberDialogProps {
  treeId: string;
  /** The member to show; null keeps the dialog closed. */
  member: Member | null;
  members: Member[];
  mode: MemberDialogMode;
  onModeChange: (mode: MemberDialogMode) => void;
  /** Owners and editors edit anyone. */
  canEdit: boolean;
  /** The tree is read-only for everyone, people's own cards included. */
  locked: boolean;
  photoUploadsEnabled: boolean;
  onClose: () => void;
  onSelectMember: (memberId: string) => void;
}

/**
 * A member's full information in a modal, with Edit for those who may: owners
 * and editors on anyone (the member form), viewers on their own card (their
 * profile, as in Settings, which also updates their person in every tree).
 */
export function MemberDialog({
  treeId,
  member,
  members,
  mode,
  onModeChange,
  canEdit,
  locked,
  photoUploadsEnabled,
  onClose,
  onSelectMember,
}: MemberDialogProps) {
  const me = trpc.users.me.useQuery();
  const isMe = Boolean(member?.userId && member.userId === me.data?.id);
  const mayEdit = canEdit || (isMe && !locked);
  const editing = mode === "edit" && mayEdit;
  const name = member ? memberFullName(member) : "";

  return (
    <Dialog
      open={member !== null}
      onClose={onClose}
      title={editing ? `Edit profile: ${name}` : name}
      variant="wide"
    >
      {member && !editing && (
        <MemberInfo
          key={member.id}
          treeId={treeId}
          member={member}
          members={members}
          onSelectMember={onSelectMember}
          onEdit={mayEdit ? () => onModeChange("edit") : undefined}
        />
      )}
      {member && editing && (
        <div key={member.id} className="space-y-4">
          <button
            type="button"
            autoFocus
            onClick={() => onModeChange("view")}
            className="text-sm text-emerald-700 hover:underline dark:text-emerald-400"
          >
            ← Back to details
          </button>
          {canEdit ? (
            <MemberPanel
              treeId={treeId}
              photoUploadsEnabled={photoUploadsEnabled}
              member={member}
              members={members}
              canEdit
              onClose={onClose}
              hideTitle
            />
          ) : (
            <>
              <p className={mutedText}>
                Saved to your profile and to your own person in the family trees you belong to.
              </p>
              <ProfileForm />
            </>
          )}
        </div>
      )}
    </Dialog>
  );
}
