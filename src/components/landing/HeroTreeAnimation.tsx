import { Logo } from "@/components/ui/Logo";

/**
 * The hero's looping "Add member" animation: a mock app window where Anna Miller gets a
 * spouse, then the couple gets a child who takes the spouse's last name.
 * Pure CSS (keyframes ff-hero-* in globals.css), so it is a server component.
 * Colours come from the canvas tokens, so it follows the light/dark theme like the real app.
 * Under prefers-reduced-motion the finished tree shows without motion.
 */

function Node({
  initials,
  name,
  years,
  x,
  y,
  className = "",
}: {
  initials: string;
  name: string;
  years: string;
  x: number;
  y: number;
  className?: string;
}) {
  return (
    <div
      className={`absolute flex w-[22%] -translate-x-1/2 flex-col items-center rounded-[2px] border bg-[var(--card)] px-0.5 py-1.5 text-center sm:px-1 shadow-sm ${className}`}
      style={{ left: `${x}%`, top: `${y}%`, borderColor: "var(--member-card-border)" }}
    >
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-700 text-[9px] font-semibold text-white">
        {initials}
      </span>
      <span className="mt-1 w-full truncate text-[9px] font-medium sm:text-[10px]">{name}</span>
      <span className="text-[8px] text-[var(--muted)]">{years}</span>
    </div>
  );
}

/** The mock "Add member" form. Both steps share one position and height, so the pointer finds Save. */
function AddForm({ step, name, relation }: { step: "spouse" | "child"; name: string; relation: string }) {
  return (
    <div
      className={`ff-hero-form ff-hero-form-${step} absolute right-3 top-3 w-[46%] rounded-[2px] border border-gray-200 bg-[var(--card)] p-2 shadow-lg dark:border-gray-700`}
    >
      <p className="text-[10px] font-semibold">Add member</p>
      <p className="mt-1 text-[8px] text-[var(--muted)]">Name</p>
      <div className="mt-0.5 rounded border border-gray-300 px-1.5 py-1 text-[10px] dark:border-gray-600">
        <span
          className={`ff-hero-typing ff-hero-typing-${step} inline-block overflow-hidden whitespace-nowrap align-bottom`}
        >
          {name}
        </span>
      </div>
      <p className="mt-1 truncate text-[8px] text-[var(--muted)]">{relation}</p>
      <span className="mt-1.5 inline-block rounded bg-emerald-700 px-1.5 py-0.5 text-[8px] font-medium text-white">
        Save
      </span>
    </div>
  );
}

export function HeroTreeAnimation() {
  return (
    <figure className="relative">
      <div
        aria-hidden="true"
        className="ff-hero relative flex h-full flex-col overflow-hidden rounded-[2px] border border-[rgb(76,88,106)] bg-[var(--canvas)] shadow-xl dark:shadow-emerald-950/40"
      >
        {/* Title bar and toolbar */}
        <div className="flex items-center justify-between border-b border-gray-200 bg-[var(--background)] px-3 py-2 dark:border-gray-800">
          <Logo size="sm" />
          <span className="ff-hero-add-btn rounded bg-emerald-700 px-2 py-1 text-[10px] font-medium text-white">
            + Add member
          </span>
        </div>

        {/* Canvas */}
        <div
          className="relative aspect-[8/7] w-full grow sm:aspect-[4/3]"
          style={{
            backgroundImage: "radial-gradient(var(--canvas-dots) 1px, transparent 1px)",
            backgroundSize: "14px 14px",
          }}
        >
          <svg
            className="absolute inset-0 h-full w-full"
            viewBox="0 0 100 75"
            preserveAspectRatio="none"
            fill="none"
          >
            {/* Grandparents: spouse line */}
            <path d="M22 11 H62" stroke="var(--line-spouse)" strokeWidth="0.6" strokeDasharray="1.5 1" />
            {/* Grandparents -> Anna */}
            <path d="M42 11 V36" stroke="var(--line-parent)" strokeWidth="0.6" />
            {/* Couple -> new child (drawn by the animation) */}
            <path
              className="ff-hero-child-line"
              d="M61 36 V61"
              stroke="var(--line-parent)"
              strokeWidth="0.6"
              pathLength={1}
            />
            {/* Anna -> new spouse (fades in, since a dashed line can't be drawn by its offset) */}
            <path
              className="ff-hero-spouse-line"
              d="M42 36 H80"
              stroke="var(--line-spouse)"
              strokeWidth="0.6"
              strokeDasharray="1.5 1"
            />
          </svg>

          <Node initials="TM" name="Thomas Miller" years="1920 – 1990" x={22} y={6} />
          <Node initials="RG" name="Rosa Garcia" years="1924 – 2001" x={62} y={6} />
          <Node initials="AM" name="Anna Miller" years="1950 –" x={42} y={39} />
          <Node
            initials="JB"
            name="James Bennett"
            years="1948 –"
            x={80}
            y={39}
            className="ff-hero-spouse ring-2 ring-emerald-500"
          />
          <Node
            initials="SB"
            name="Sofia Bennett"
            years="1982 –"
            x={61}
            y={72}
            className="ff-hero-child ring-2 ring-emerald-500"
          />

          <AddForm step="spouse" name="James Bennett" relation="Spouse of Anna Miller" />
          <AddForm step="child" name="Sofia Bennett" relation="Child of Anna & James" />

          {/* Pointer */}
          <span className="ff-hero-cursor absolute h-3 w-3 rounded-full border-2 border-white bg-emerald-500 shadow" />
        </div>
      </div>
      <figcaption className="sr-only">Animation: adding a spouse, then a child, to a family tree</figcaption>
    </figure>
  );
}
