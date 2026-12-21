"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export interface KebabMenuItem {
  label: string;
  onSelect?: () => void;
  danger?: boolean;
  disabled?: boolean;
  /** When set, the item is a radio choice (e.g. the current view) and shows a check mark. */
  checked?: boolean;
  /** Draws a divider above the item. */
  separatorBefore?: boolean;
}

export function KebabMenu({
  label,
  items,
  icon = "⋮",
  buttonClassName = "rounded px-2 py-1 text-lg leading-none hover:bg-gray-100 dark:hover:bg-gray-800",
  menuClassName = "right-0 w-44",
}: {
  label: string;
  items: KebabMenuItem[];
  icon?: ReactNode;
  /** Replaces the default small icon-button look. */
  buttonClassName?: string;
  /** Position and width of the menu (default: right-aligned, 11 rem). */
  menuClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  // Keep labels aligned when some items have a check-mark column.
  const hasChecks = items.some((item) => item.checked !== undefined);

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

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={buttonClassName}
      >
        {icon}
      </button>
      {open && (
        <div
          role="menu"
          className={`absolute ${menuClassName} z-30 mt-1 rounded border border-gray-200 bg-background py-1 shadow-lg dark:border-gray-700`}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role={item.checked === undefined ? "menuitem" : "menuitemradio"}
              aria-checked={item.checked}
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onSelect?.();
              }}
              className={`block w-full px-3 py-2 text-left text-sm hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent dark:hover:bg-gray-800 ${
                item.danger ? "text-red-600 dark:text-red-400" : ""
              } ${item.separatorBefore ? "mt-1 border-t border-gray-200 dark:border-gray-700" : ""}`}
            >
              {hasChecks && (
                <span aria-hidden="true" className="inline-block w-5">
                  {item.checked ? "✓" : ""}
                </span>
              )}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
