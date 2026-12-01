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
import { memberFullName } from "@/lib/member-format";
import {
  RELATIVE_KINDS,
  RELATIVE_LABEL,
  RELATIVE_NOUN,
  relativeEdge,
  type RelativeKind,
} from "@/lib/relationship-kind";
import {
  buildKinship,
  linkOptions,
  NEW_MEMBER_ID,
  subjectView,
  type Edge,
} from "@/lib/relationship-rules";
import { getErrorMessage } from "@/lib/trpc-error";
import { trpc } from "@/trpc/client";
import type { Member } from "@/trpc/types";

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
  // Which kinds each candidate may take; candidates with none aren't offered.
  const options = useMemo(
    () => linkOptions(subjectView(buildKinship(edges), person), candidates),
    [edges, person, candidates],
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter(
      (other) =>
        (targetIds.includes(other.id) ||
          (options.has(other.id) &&
            (!kind ||
              (atLimit ? options.get(other.id)!.has(kind) : optionsWithPicks.get(other.id)?.has(kind))))) &&
        (!q || memberFullName(other).toLowerCase().includes(q)),
    );
  }, [candidates, options, optionsWithPicks, targetIds, atLimit, kind, search]);

  const name = subject.kind === "saved" ? memberFullName(subject.member) : subject.name;
  const targets = targetIds
    .map((id) => candidates.find((other) => other.id === id))
    .filter((other): other is Member => Boolean(other));
  const targetNames = targets.map((other) => memberFullName(other));

  const toggle = (memberId: string) => {
    addRelationship.reset();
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
      <label className="block space-y-1">
        <span className="text-sm font-medium">Relationship</span>
        <select
          required
          value={kind}
          onChange={(event) => {
            const next = event.target.value as RelativeKind;
            setKind(next);
            setTargetIds((ids) => ids.filter((id) => allows(id, next)).slice(0, maxPicksFor(next)));
            addRelationship.reset();
          }}
          className={inputClass}
        >
          <option value="" disabled>
            Choose a relationship…
          </option>
          {RELATIVE_KINDS.map((value) => (
            <option
              key={value}
              value={value}
              disabled={
                targets.length
                  ? !targets.every((other) => allows(other.id, value))
                  : !Array.from(options.values()).some((kinds) => kinds.has(value))
              }
            >
              {RELATIVE_LABEL[value]}
            </option>
          ))}
        </select>
        <span className={`block ${mutedText}`}>The selected family member&apos;s role toward {name}.</span>
      </label>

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
                  <span className="min-w-0 truncate">{memberFullName(other)}</span>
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

      <div className="flex justify-end gap-2">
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
