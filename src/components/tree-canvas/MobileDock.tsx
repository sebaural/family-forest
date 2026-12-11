"use client";

import type { ReactNode } from "react";

interface DockAction {
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
}

/**
 * Phones: a floating bar along the bottom of the Graph view, within thumb
 * reach, with the canvas actions the header can't fit.
 */
export function MobileDock({ actions }: { actions: DockAction[] }) {
  return (
    <nav
      aria-label="Graph actions"
      className="pointer-events-none absolute inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-10 flex justify-center px-3 md:hidden"
    >
      <div className="pointer-events-auto flex items-stretch gap-1 rounded-2xl border border-[color:var(--card-border)] bg-[color:var(--card)] p-1 shadow-lg">
        {actions.map((action) => (
          <button
            key={action.label}
            type="button"
            onClick={action.onSelect}
            disabled={action.disabled}
            aria-label={action.label}
            title={action.label}
            className="flex min-h-11 min-w-12 flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-xl px-1.5 text-[11px] text-[color:var(--muted)] hover:bg-gray-500/15 hover:text-[color:var(--foreground)] disabled:opacity-40"
          >
            {action.icon}
            {action.label}
          </button>
        ))}
      </div>
    </nav>
  );
}

const iconProps = {
  viewBox: "0 0 20 20",
  width: 18,
  height: 18,
  "aria-hidden": true,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export const DockIcons = {
  add: (
    <svg {...iconProps}>
      <path d="M10 4v12M4 10h12" />
    </svg>
  ),
  center: (
    <svg {...iconProps}>
      <circle cx="10" cy="10" r="5.5" />
      <circle cx="10" cy="10" r="1.5" fill="currentColor" />
      <path d="M10 1.5v3M10 15.5v3M1.5 10h3M15.5 10h3" />
    </svg>
  ),
  zoomIn: (
    <svg {...iconProps}>
      <circle cx="8.5" cy="8.5" r="5.5" />
      <path d="M12.5 12.5l5 5M6 8.5h5M8.5 6v5" />
    </svg>
  ),
  zoomOut: (
    <svg {...iconProps}>
      <circle cx="8.5" cy="8.5" r="5.5" />
      <path d="M12.5 12.5l5 5M6 8.5h5" />
    </svg>
  ),
  fit: (
    <svg {...iconProps}>
      <path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4" />
    </svg>
  ),
  share: (
    <svg {...iconProps}>
      <path d="M10 13V3M6 7l4-4 4 4M4 11v5.5h12V11" />
    </svg>
  ),
};
