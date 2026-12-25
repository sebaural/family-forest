"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";
import { memo } from "react";
import type { MemberNodeType } from "@/hooks/useTreeGraph";
import { defaultAvatar, formatLifespan, memberFullName, memberInitials } from "@/lib/member-format";

// Handles only anchor edges (the canvas uses loose connections and users can't
// draw links), so they stay invisible.
const HANDLE_CLASS = "!h-1 !w-1 !min-h-0 !min-w-0 !border-0 !bg-transparent";

const STATUS_PILL = {
  living: { label: "Living", className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  deceased: { label: "Deceased", className: "bg-gray-500/15 text-gray-600 dark:text-gray-400" },
  ancestor: { label: "Direct Ancestor", className: "bg-sky-500/15 text-sky-700 dark:text-sky-300" },
} as const;

/**
 * A 152 × 128 card: photo or default avatar (initials when photos are off), the full name on up to two lines,
 * lifespan with age, and a status tag. Editors get a "+" for adding relatives,
 * and anyone with descendants a collapse toggle below the card.
 */
export const MemberNode = memo(function MemberNode({ data, selected }: NodeProps<MemberNodeType>) {
  const { member } = data;
  const name = memberFullName(member);
  const showDates = data.showDates !== false;
  const lifespan = showDates ? formatLifespan(member.birthDate, member.deathDate) : "";
  const photo =
    data.showPhotos !== false
      ? (member.accountPhotoUrl ?? member.photoUrl ?? defaultAvatar(member.gender))
      : null;
  const pill = data.directAncestor ? STATUS_PILL.ancestor : data.status ? STATUS_PILL[data.status] : null;
  const place = data.showPlaces ? member.birthPlace : null;

  const border = selected
    ? "border-emerald-500 shadow-[0_0_0_1px_rgb(16_185_129),0_0_22px_-4px_rgb(16_185_129/0.7)]"
    : data.match
      ? "border-amber-400 shadow-[0_0_0_2px_rgb(251_191_36/0.6)]"
      : data.highlighted
        ? "border-[color:var(--line-active)]"
        : "border-[color:var(--member-card-border)]";

  return (
    <div
      title={name}
      data-member-id={member.id}
      data-dimmed={data.dimmed || undefined}
      className={`group relative flex h-[128px] w-[152px] flex-col items-center rounded border bg-[color:var(--card)] px-2 pb-2 pt-2.5 text-center text-[color:var(--foreground)] shadow-sm transition-[opacity,box-shadow,border-color] duration-150 ${border} ${
        data.dimmed ? "opacity-25" : ""
      }`}
    >
      <Handle type="source" position={Position.Top} id="top" className={HANDLE_CLASS} isConnectable={false} />
      <Handle type="source" position={Position.Bottom} id="bottom" className={HANDLE_CLASS} isConnectable={false} />
      <Handle type="source" position={Position.Left} id="left" className={HANDLE_CLASS} isConnectable={false} />
      <Handle type="source" position={Position.Right} id="right" className={HANDLE_CLASS} isConnectable={false} />

      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- photo hosts aren't known up front
        <img
          src={photo}
          // Drawn by exports when the photo can't be loaded.
          data-fallback={defaultAvatar(member.gender)}
          alt=""
          // Not loading="lazy": graph exports need every node's photo loaded.
          decoding="async"
          referrerPolicy="no-referrer"
          className="h-10 w-10 shrink-0 rounded-full object-cover"
        />
      ) : (
        <span
          aria-hidden
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
            member.gender === "FEMALE"
              ? "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300"
              : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
          }`}
        >
          {memberInitials(member)}
        </span>
      )}
      <p
        className={`mt-1.5 w-full break-words text-[12px] font-semibold leading-[15px] ${
          place ? "line-clamp-1" : "line-clamp-2"
        }`}
      >
        {name}
      </p>
      {lifespan && <p className="mt-0.5 text-[10.5px] leading-tight text-[color:var(--muted)]">{lifespan}</p>}
      {place && (
        <p className="w-full truncate text-[10px] leading-tight text-[color:var(--muted)]">{place}</p>
      )}
      {pill && (
        <span className={`mt-auto rounded-full px-2 py-px text-[10px] font-medium ${pill.className}`}>
          {pill.label}
        </span>
      )}

      {data.onMenu && (
        <button
          type="button"
          data-export="skip"
          aria-label={`Add a relative or edit ${name}`}
          tabIndex={-1}
          onClick={(event) => {
            event.stopPropagation();
            const rect = event.currentTarget.getBoundingClientRect();
            data.onMenu?.(member, rect.right, rect.bottom);
          }}
          className={`nodrag nopan absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border border-[color:var(--card-border)] bg-[color:var(--card)] text-sm leading-none text-[color:var(--muted)] shadow-sm transition-opacity hover:text-emerald-500 max-md:h-8 max-md:w-8 ${
            selected ? "opacity-100" : "opacity-0 group-hover:opacity-100 max-md:hidden"
          }`}
        >
          +
        </button>
      )}

      {data.onToggleCollapse && (data.collapsed || (data.descendantCount ?? 0) > 0) && (
        <button
          type="button"
          aria-label={
            data.collapsed
              ? `Show ${name}'s descendants`
              : `Hide ${name}'s ${data.descendantCount} descendants`
          }
          aria-expanded={!data.collapsed}
          tabIndex={-1}
          onClick={(event) => {
            event.stopPropagation();
            data.onToggleCollapse?.(member.id);
          }}
          className="nodrag nopan absolute -bottom-3 left-1/2 flex h-6 min-w-6 -translate-x-1/2 items-center justify-center rounded-full border border-[color:var(--card-border)] bg-[color:var(--card)] px-1.5 text-xs leading-none text-[color:var(--muted)] shadow-sm hover:text-emerald-500"
        >
          {data.collapsed ? `+${data.descendantCount ?? ""}` : "−"}
        </button>
      )}
    </div>
  );
});
