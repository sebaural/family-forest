"use client";

import { useMemo, useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { Spinner } from "@/components/ui/Spinner";
import {
  errorText,
  inputClass,
  mutedText,
  primaryButton,
  secondaryButton,
} from "@/components/ui/styles";
import { buildCouples, familyContext, relationHint, suggestedKind } from "@/lib/member-context";
import { formatLifeYears, memberFullName } from "@/lib/member-format";
import { memberMatches } from "@/lib/member-search";
import {
  RELATIVE_KINDS,
  RELATIVE_NOUN,
  relativeEdge,
  type RelativeKind,
} from "@/lib/relationship-kind";
import {
  buildKinship,
  kindError,
  linkOptions,
  NEW_MEMBER_ID,
  subjectView,
  type Edge,
} from "@/lib/relationship-rules";
import { getErrorMessage } from "@/lib/trpc-error";
import { trpc } from "@/trpc/client";
import type { Member } from "@/trpc/types";

/** Each option reads as a sentence about the selected member: "Parent of Paul Smolin". */
const RELATIVE_SENTENCE: Record<RelativeKind, string> = {
  PARENT: "Parent of",
  CHILD: "Child of",
  SPOUSE: "Spouse of",
  PARTNER: "Partner of",
};

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** A rule's message, said about the people in the dialog. */
function shortReason(reason: string, kind: RelativeKind, subjectName: string, targetName: string): string {
  switch (reason) {
    case "A person can have at most two parents":
      return `${kind === "PARENT" ? subjectName : targetName} already has two parents`;
    case "A child must be born after their parent":
      return `${targetName} was born before ${subjectName}`;
    case "A parent must be born before their child":
      return `${targetName} was born after ${subjectName}`;
    default:
      return lowerFirst(reason);
  }
}

/**
 * The subject of the dialog: a saved member, or one still being added. A pending
 * member's queued links are edges on NEW_MEMBER_ID, so the rules see them too.
 */
type Subject =
  | { kind: "saved"; member: Member }
  | { kind: "pending"; name: string; birthDate: string | null; links: Edge[] };

interface RelationshipFormProps {
  treeId: string;
  subject: Subject;
  candidates: Member[];
  /** The tree's relationships, which decide what each candidate may become. */
  relationships: readonly Edge[];
  onClose: () => void;
  /** Pending mode: hand the choice back instead of saving it. */
  onPick?: (kind: RelativeKind, relative: Member) => void;
}

function RelationshipForm({
  treeId,
  subject,
  candidates,
  relationships,
  onClose,
  onPick,
}: RelationshipFormProps) {
  // No default: the user picks the role explicitly.
  const [kind, setKind] = useState<RelativeKind | "">("");
  // Usually one member; up to two when adding parents.
  const [targetIds, setTargetIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  const utils = trpc.useUtils();
  const addRelationship = trpc.relationships.add.useMutation();

  const subjectMember = subject.kind === "saved" ? subject.member : null;
  const pendingBirthDate = subject.kind === "pending" ? subject.birthDate : null;
  const pendingLinks = subject.kind === "pending" ? subject.links : null;
  const edges = useMemo(
    () => (pendingLinks ? [...relationships, ...pendingLinks] : relationships),
    [relationships, pendingLinks],
  );
  const person = useMemo(
    () => subjectMember ?? { id: NEW_MEMBER_ID, birthDate: pendingBirthDate },
    [subjectMember, pendingBirthDate],
  );
  const kinship = useMemo(() => buildKinship(edges), [edges]);
  const view = useMemo(() => subjectView(kinship, person), [kinship, person]);
  const couples = useMemo(() => buildCouples(edges), [edges]);
  const membersById = useMemo(() => new Map(candidates.map((other) => [other.id, other])), [candidates]);
  // Which kinds each candidate may take; candidates with none aren't offered.
  const options = useMemo(() => linkOptions(view, candidates), [view, candidates]);
  // Years, family and kinship on each row, so members who share a name can be told apart.
  const details = useMemo(
    () =>
      new Map(
        candidates.map((other) => [
          other.id,
          {
            years: formatLifeYears(other.birthDate, other.deathDate),
            family: familyContext(other, kinship, couples, membersById),
            hint: relationHint(view, other, couples),
          },
        ]),
      ),
    [candidates, kinship, couples, membersById, view],
  );
  const allows = (memberId: string, value: RelativeKind) => options.get(memberId)?.has(value) ?? false;

  // Both parents can be picked at once, up to the two a person may have.
  const parentCount = useMemo(
    () => edges.filter((edge) => edge.type === "PARENT_CHILD" && edge.toId === person.id).length,
    [edges, person.id],
  );
  const maxPicksFor = (value: RelativeKind | "") => (value === "PARENT" ? Math.max(1, 2 - parentCount) : 1);
  const maxPicks = maxPicksFor(kind);
  const multi = maxPicks > 1;
  const atLimit = targetIds.length >= maxPicks;

  // With a parent already picked, the rules see it as linked, e.g. the second
  // parent can't be the first one's own ancestor or descendant.
  const optionsWithPicks = useMemo(() => {
    if (!multi || !kind || targetIds.length === 0) return options;
    const picked = targetIds.map((id) => relativeEdge(kind, person.id, id));
    return linkOptions(subjectView(buildKinship([...edges, ...picked]), person), candidates);
  }, [multi, kind, targetIds, options, edges, person, candidates]);
  const pickable = (memberId: string) =>
    !kind || (atLimit ? allows(memberId, kind) : (optionsWithPicks.get(memberId)?.has(kind) ?? false));

  // Close relatives first, then by name; namesakes sit together, oldest first.
  const sorted = useMemo(
    () =>
      [...candidates].sort(
        (a, b) =>
          Number(!details.get(a.id)?.hint) - Number(!details.get(b.id)?.hint) ||
          memberFullName(a).localeCompare(memberFullName(b)) ||
          (a.birthDate?.getTime() ?? Infinity) - (b.birthDate?.getTime() ?? Infinity),
      ),
    [candidates, details],
  );

  const filtered = useMemo(
    () =>
      sorted.filter(
        (other) =>
          (targetIds.includes(other.id) ||
            (options.has(other.id) &&
              (!kind ||
                (atLimit ? options.get(other.id)!.has(kind) : optionsWithPicks.get(other.id)?.has(kind))))) &&
          memberMatches(other, search),
      ),
    [sorted, options, optionsWithPicks, targetIds, atLimit, kind, search],
  );

  const name = subject.kind === "saved" ? memberFullName(subject.member) : subject.name;
  const targets = targetIds
    .map((id) => candidates.find((other) => other.id === id))
    .filter((other): other is Member => Boolean(other));
  const targetNames = targets.map((other) => memberFullName(other));
  // Why the one picked member can't take a kind, shown on that option.
  const blockedReason = (value: RelativeKind): string | null => {
    if (targets.length !== 1) return null;
    const reason = kindError(view, targets[0], value);
    return reason && shortReason(reason, value, name, targetNames[0]);
  };
  const suggestion =
    targets.length === 1
      ? suggestedKind(details.get(targets[0].id)?.hint ?? null, options.get(targets[0].id) ?? new Set())
      : null;

  const chooseKind = (next: RelativeKind) => {
    setKind(next);
    setTargetIds((ids) => ids.filter((id) => allows(id, next)).slice(0, maxPicksFor(next)));
    addRelationship.reset();
  };

  const toggle = (memberId: string) => {
    addRelationship.reset();
    // Picking someone before a relationship pre-selects the likely one, e.g. a
    // parent's spouse as the other parent; it can still be changed.
    if (!kind) {
      const likely = suggestedKind(details.get(memberId)?.hint ?? null, options.get(memberId) ?? new Set());
      if (likely) setKind(likely);
    }
    setTargetIds((ids) => {
      if (!multi) return [memberId];
      if (ids.includes(memberId)) return ids.filter((id) => id !== memberId);
      return ids.length < maxPicks ? [...ids, memberId] : ids;
    });
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!kind || targets.length === 0 || targets.length > maxPicks) return;
    if (!targets.every((other) => allows(other.id, kind))) return;
    if (subject.kind === "pending") {
      for (const other of targets) onPick?.(kind, other);
      onClose();
      return;
    }
    // "target is the member's <kind>", stored as a directed edge. One after
    // another, so the server checks the second parent against the first.
    setSaving(true);
    const saved: string[] = [];
    try {
      for (const other of targets) {
        await addRelationship.mutateAsync({ treeId, ...relativeEdge(kind, subject.member.id, other.id) });
        saved.push(other.id);
      }
      onClose();
    } catch {
      // The error shows below; what was already saved leaves the selection.
      setTargetIds((ids) => ids.filter((id) => !saved.includes(id)));
    } finally {
      setSaving(false);
      if (saved.length) {
        void utils.relationships.list.invalidate({ treeId });
        void utils.activity.list.invalidate({ treeId });
      }
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4">
      <fieldset className="space-y-1">
        <legend className="text-sm font-medium">Relationship</legend>
        <span className={`block ${mutedText}`}>What the selected family member is to {name}.</span>
        <div className="space-y-1 pt-1">
          {RELATIVE_KINDS.map((value) => {
            const reason = blockedReason(value);
            const disabled = targets.length
              ? !targets.every((other) => allows(other.id, value))
              : !Array.from(options.values()).some((kinds) => kinds.has(value));
            return (
              <label
                key={value}
                className={`flex items-center gap-2 rounded px-2 py-1 text-sm ${
                  disabled
                    ? "cursor-not-allowed opacity-50"
                    : "cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800"
                } ${kind === value ? "bg-emerald-100 dark:bg-emerald-950" : ""}`}
              >
                <input
                  type="radio"
                  name="relationship-kind"
                  value={value}
                  checked={kind === value}
                  disabled={disabled}
                  onChange={() => chooseKind(value)}
                  className="accent-emerald-600"
                />
                <span>
                  {RELATIVE_SENTENCE[value]} {name}
                </span>
                {suggestion === value && !disabled && (
                  <span className="rounded bg-emerald-100 px-1.5 text-xs text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200">
                    Suggested
                  </span>
                )}
                {disabled && reason && (
                  <span className="min-w-0 truncate text-xs text-gray-500 dark:text-gray-400" title={reason}>
                    Not possible: {reason}
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="space-y-1">
        <label className="block space-y-1">
          <span className="text-sm font-medium">{multi ? "Family members" : "Family member"}</span>
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search members"
            className={inputClass}
          />
        </label>
        <ul className="max-h-48 space-y-1 overflow-y-auto rounded border border-gray-200 p-1 dark:border-gray-800">
          {filtered.map((other) => {
            const selected = targetIds.includes(other.id);
            const detail = details.get(other.id);
            const subline = [detail?.years, detail?.family].filter(Boolean).join(" · ");
            const blocked = multi && !selected && (atLimit || !pickable(other.id));
            return (
              <li key={other.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  disabled={blocked}
                  onClick={() => toggle(other.id)}
                  className={`flex w-full items-center gap-2 rounded px-2 py-1 text-left text-sm hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-gray-800 ${
                    selected ? "bg-emerald-100 dark:bg-emerald-950" : ""
                  }`}
                >
                  {multi && (
                    <span aria-hidden className="w-4 shrink-0 text-emerald-600 dark:text-emerald-400">
                      {selected ? "✓" : ""}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="min-w-0 truncate">{memberFullName(other)}</span>
                      {detail?.hint && (
                        <span className="shrink-0 rounded bg-gray-100 px-1.5 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                          {detail.hint}
                        </span>
                      )}
                    </span>
                    {subline && (
                      <span className="block truncate text-xs text-gray-500 dark:text-gray-400">
                        {subline}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
          {filtered.length === 0 && (
            <li className={`px-2 py-1 ${mutedText}`}>
              {kind && !search.trim()
                ? `No members can be added as ${name}'s ${RELATIVE_NOUN[kind]}`
                : "No members match"}
            </li>
          )}
        </ul>
        {multi && <span className={`block ${mutedText}`}>Pick up to two parents.</span>}
      </div>

      {kind && targets.length > 0 && (
        <p role="status" className="rounded bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
          {targetNames.map((targetName, index) => (
            <span key={targetName + index}>
              {index > 0 && " and "}
              <strong>{targetName}</strong>
            </span>
          ))}{" "}
          will be added as <strong>{name}</strong>&apos;s {RELATIVE_NOUN[kind]}
          {targets.length > 1 ? "s" : ""}.
        </p>
      )}

      {addRelationship.error && (
        <p role="alert" className={errorText}>
          {getErrorMessage(addRelationship.error)}
        </p>
      )}

      <div className="flex items-center justify-end gap-2">
        {!saving && (targets.length === 0 || !kind) && (
          <span className={`mr-auto ${mutedText}`}>
            {targets.length === 0
              ? `Pick ${multi ? "family members" : "a family member"}`
              : `Choose how ${targetNames.join(" and ")} ${targets.length > 1 ? "are" : "is"} related to ${name}`}
          </span>
        )}
        <button type="button" onClick={onClose} className={secondaryButton}>
          Cancel
        </button>
        <button type="submit" disabled={!kind || targets.length === 0 || saving} className={primaryButton}>
          {saving && <Spinner />}
          {targets.length > 1 ? "Add relationships" : "Add relationship"}
        </button>
      </div>
    </form>
  );
}

export function RelationshipDialog({
  open,
  ...props
}: RelationshipFormProps & { open: boolean }) {
  return (
    <Dialog open={open} onClose={props.onClose} title="Add relationship">
      <RelationshipForm {...props} />
    </Dialog>
  );
}
