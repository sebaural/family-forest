"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { TreeViewOptions } from "@/lib/tree-view-options";

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

export function SearchIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="15"
      height="15"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    >
      <circle cx="8.5" cy="8.5" r="5.5" />
      <path d="m13 13 4 4" />
    </svg>
  );
}

/**
 * The workspace search box: members by name, place or year. "/" or Ctrl/⌘+K
 * focuses it. In the Graph view Enter (or ↓) jumps to the next match and
 * Shift+Enter (or ↑) to the previous one.
 */
export function TreeSearch({
  value,
  onChange,
  resultCount,
  activeIndex,
  onStep,
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  resultCount: number;
  /** Position of the match in view, or -1. */
  activeIndex: number;
  /** Move to the next (1) or previous (-1) match; omit to not offer stepping. */
  onStep?: (direction: 1 | -1) => void;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const statusId = useId();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      // The header renders a box per layout; only the visible one takes focus.
      if (!inputRef.current?.offsetParent) return;
      const isSlash = event.key === "/" && !isTypingTarget(event.target);
      const isCommandK = event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey);
      if (isSlash || isCommandK) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const hasQuery = value.trim() !== "";
  return (
    <div className={`relative ${className}`}>
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[color:var(--muted)]">
        <SearchIcon />
      </span>
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (!onStep) return;
          if (event.key === "Enter" || event.key === "ArrowDown") {
            event.preventDefault();
            onStep(event.shiftKey ? -1 : 1);
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            onStep(-1);
          } else if (event.key === "Escape") {
            onChange("");
          }
        }}
        placeholder="Search members, places, years…"
        aria-label="Search members"
        aria-describedby={statusId}
        className="h-9 w-full rounded-full border border-gray-300 bg-transparent pl-9 pr-20 text-sm placeholder:text-[color:var(--muted)] focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 dark:border-gray-700 [&::-webkit-search-cancel-button]:hidden"
      />
      <span
        id={statusId}
        aria-live="polite"
        className="absolute inset-y-0 right-8 flex items-center text-xs text-[color:var(--muted)]"
      >
        {hasQuery &&
          (resultCount === 0
            ? "None"
            : activeIndex >= 0
              ? `${activeIndex + 1}/${resultCount}`
              : `${resultCount}`)}
      </span>
      {hasQuery && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onChange("");
            inputRef.current?.focus();
          }}
          className="absolute inset-y-0 right-0 px-3 text-[color:var(--muted)] hover:text-[color:var(--foreground)]"
        >
          ×
        </button>
      )}
    </div>
  );
}

const TOGGLES: {
  key: keyof Pick<TreeViewOptions, "showDates" | "showPhotos" | "showPlaces" | "showLanes" | "showLabels">;
  label: string;
}[] = [
  { key: "showDates", label: "Dates" },
  { key: "showPhotos", label: "Photos" },
  { key: "showPlaces", label: "Birthplaces" },
  { key: "showLanes", label: "Generation lanes" },
  { key: "showLabels", label: "Relationship labels on hover" },
];

/** "View ▾": what the cards show, and which people stand out. */
export function ViewOptionsMenu({
  options,
  onChange,
  hasSelection,
  buttonClassName,
}: {
  options: TreeViewOptions;
  onChange: (next: TreeViewOptions) => void;
  /** Focus branch needs someone selected. */
  hasSelection: boolean;
  buttonClassName: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const set = (patch: Partial<TreeViewOptions>) => onChange({ ...options, ...patch });
  const active =
    options.status !== "all" ||
    options.focusBranch ||
    options.showPlaces ||
    !options.showDates ||
    !options.showPhotos;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
        className={buttonClassName}
        title="View options"
      >
        <FilterIcon />
        <span className="max-lg:sr-only">View</span>
        {active && <span aria-label="(filters on)" className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
        <span aria-hidden className="text-xs opacity-70">
          ▾
        </span>
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="View options"
          className="absolute right-0 z-30 mt-1 w-64 space-y-3 rounded-lg border border-gray-200 bg-background p-3 text-sm shadow-lg dark:border-gray-700"
        >
          <fieldset className="space-y-1.5">
            <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-[color:var(--muted)]">
              Show
            </legend>
            {TOGGLES.map((toggle) => (
              <label key={toggle.key} className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={options[toggle.key]}
                  onChange={(event) => set({ [toggle.key]: event.target.checked })}
                  className="h-4 w-4 accent-emerald-600"
                />
                {toggle.label}
              </label>
            ))}
          </fieldset>
          <fieldset className="space-y-1.5">
            <legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-[color:var(--muted)]">
              People
            </legend>
            <div className="inline-flex rounded-md border border-gray-300 p-0.5 dark:border-gray-700">
              {(["all", "living", "deceased"] as const).map((status) => (
                <label
                  key={status}
                  className="cursor-pointer rounded px-2.5 py-1 text-xs capitalize has-[:checked]:bg-emerald-600 has-[:checked]:text-white has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-emerald-600"
                >
                  <input
                    type="radio"
                    name="status-filter"
                    checked={options.status === status}
                    onChange={() => set({ status })}
                    className="sr-only"
                  />
                  {status}
                </label>
              ))}
            </div>
            <label className="flex cursor-pointer items-start gap-2 pt-1">
              <input
                type="checkbox"
                checked={options.focusBranch}
                onChange={(event) => set({ focusBranch: event.target.checked })}
                className="mt-0.5 h-4 w-4 accent-emerald-600"
              />
              <span>
                Focus branch
                <span className="block text-xs text-[color:var(--muted)]">
                  {hasSelection
                    ? "Dims everyone outside the selected person's line."
                    : "Select someone to focus on their line."}
                </span>
              </span>
            </label>
          </fieldset>
        </div>
      )}
    </div>
  );
}

function FilterIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="15"
      height="15"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    >
      <path d="M3 5h14M6 10h8M8.5 15h3" />
    </svg>
  );
}

export function GraphIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="15"
      height="15"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
    >
      <rect x="7.5" y="2.5" width="5" height="4" rx="1" />
      <rect x="2.5" y="13.5" width="5" height="4" rx="1" />
      <rect x="12.5" y="13.5" width="5" height="4" rx="1" />
      <path d="M10 6.5v3.5M5 13.5V10h10v3.5" />
    </svg>
  );
}

export function ListIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="15"
      height="15"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    >
      <path d="M7 5h10M7 10h10M7 15h10M3 5h.01M3 10h.01M3 15h.01" />
    </svg>
  );
}
