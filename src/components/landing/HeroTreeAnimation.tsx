/**
 * The hero's looping "Add member" animation: a mock app window with a small tree.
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
      className={`absolute flex w-[22%] -translate-x-1/2 flex-col items-center rounded-md border bg-[var(--card)] px-1 py-1.5 text-center shadow-sm ${className}`}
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

export function HeroTreeAnimation() {
  return (
    <figure className="relative">
      <div
        aria-hidden="true"
        className="ff-hero relative overflow-hidden rounded-xl border border-gray-200 bg-[var(--canvas)] shadow-xl dark:border-gray-800 dark:shadow-emerald-950/40"
      >
        {/* Title bar and toolbar */}
        <div className="flex items-center justify-between border-b border-gray-200 bg-[var(--background)] px-3 py-2 dark:border-gray-800">
          <span className="text-xs font-semibold">🌳 FamilyForest</span>
          <span className="ff-hero-add-btn rounded bg-emerald-700 px-2 py-1 text-[10px] font-medium text-white">
            + Add member
          </span>
        </div>

        {/* Canvas */}
        <div
          className="relative aspect-[4/3] w-full"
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
            <path d="M27 11 H73" stroke="var(--line-spouse)" strokeWidth="0.6" strokeDasharray="1.5 1" />
            {/* Grandparents -> parent */}
            <path d="M50 11 V36" stroke="var(--line-parent)" strokeWidth="0.6" />
            {/* Parent -> new child (drawn by the animation) */}
            <path
              className="ff-hero-line"
              d="M50 36 C50 50 72 46 72 62"
              stroke="var(--line-parent)"
              strokeWidth="0.6"
              pathLength={1}
            />
            {/* Parent -> existing child */}
            <path d="M50 36 C50 50 28 46 28 62" stroke="var(--line-parent)" strokeWidth="0.6" />
          </svg>

          <Node initials="CP" name="Carlos Pereira" years="1920 – 1990" x={27} y={6} />
          <Node initials="CN" name="Conchita Nunes" years="1924 – 2001" x={73} y={6} />
          <Node initials="GP" name="Gallina Pereira" years="1950 –" x={50} y={39} />
          <Node initials="LS" name="Leonidas Pereira" years="1978 –" x={28} y={72} />
          <Node
            initials="MP"
            name="Maria Pereira"
            years="1982 –"
            x={72}
            y={72}
            className="ff-hero-new ring-2 ring-emerald-500"
          />

          {/* Add-member form */}
          <div className="ff-hero-form absolute right-3 top-3 w-[46%] rounded-md border border-gray-200 bg-[var(--card)] p-2 shadow-lg dark:border-gray-700">
            <p className="text-[10px] font-semibold">Add member</p>
            <p className="mt-1 text-[8px] text-[var(--muted)]">Name</p>
            <div className="mt-0.5 rounded border border-gray-300 px-1.5 py-1 text-[10px] dark:border-gray-600">
              <span className="ff-hero-typing inline-block overflow-hidden whitespace-nowrap align-bottom">
                Maria Pereira
              </span>
            </div>
            <p className="mt-1 text-[8px] text-[var(--muted)]">Child of Gallina Pereira</p>
            <span className="mt-1.5 inline-block rounded bg-emerald-700 px-1.5 py-0.5 text-[8px] font-medium text-white">
              Save
            </span>
          </div>

          {/* Pointer */}
          <span className="ff-hero-cursor absolute h-3 w-3 rounded-full border-2 border-white bg-emerald-500 shadow" />
        </div>
      </div>
      <figcaption className="sr-only">Animation: adding a member to a family tree</figcaption>
    </figure>
  );
}
