"use client";

import { useTheme } from "@/hooks/useTheme";
import type { ThemeChoice } from "@/lib/theme";

function SunIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="16"
      height="16"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    >
      <circle cx="10" cy="10" r="3.5" />
      <path d="M10 1.75v2M10 16.25v2M1.75 10h2M16.25 10h2M4.17 4.17l1.41 1.41M14.42 14.42l1.41 1.41M4.17 15.83l1.41-1.41M14.42 5.58l1.41-1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="16"
      height="16"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    >
      <path d="M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7Z" />
    </svg>
  );
}

const pill =
  "flex h-7 w-7 items-center justify-center rounded-full text-gray-500 transition-colors hover:text-gray-900 aria-pressed:bg-white aria-pressed:text-gray-900 aria-pressed:shadow-sm dark:text-gray-400 dark:hover:text-gray-100 dark:aria-pressed:bg-gray-700 dark:aria-pressed:text-gray-100";

/**
 * Sun/moon switch for the header. Picking one saves an explicit choice; Settings offers "System".
 * Phones get one button that flips the theme; wider screens get the two-pill switch.
 */
export function ThemeToggle() {
  const { resolved, setChoice } = useTheme();
  const next = resolved === "dark" ? "light" : "dark";
  return (
    <>
      <button
        type="button"
        aria-label={`Switch to ${next} theme`}
        title={`Switch to ${next} theme`}
        onClick={() => setChoice(next)}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-gray-100 text-gray-700 hover:text-gray-900 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:text-gray-100 sm:hidden"
      >
        {/* Shows the theme you'd switch to. */}
        {next === "dark" ? <MoonIcon /> : <SunIcon />}
      </button>
      <ThemePills resolved={resolved} setChoice={setChoice} />
    </>
  );
}

function ThemePills({
  resolved,
  setChoice,
}: {
  resolved: ReturnType<typeof useTheme>["resolved"];
  setChoice: ReturnType<typeof useTheme>["setChoice"];
}) {
  return (
    <div
      role="group"
      aria-label="Colour theme"
      className="hidden shrink-0 items-center gap-0.5 rounded-full border border-gray-200 bg-gray-100 p-0.5 dark:border-gray-700 dark:bg-gray-800 sm:flex"
    >
      <button
        type="button"
        aria-label="Light theme"
        aria-pressed={resolved === "light"}
        onClick={() => setChoice("light")}
        className={pill}
      >
        <SunIcon />
      </button>
      <button
        type="button"
        aria-label="Dark theme"
        aria-pressed={resolved === "dark"}
        onClick={() => setChoice("dark")}
        className={pill}
      >
        <MoonIcon />
      </button>
    </div>
  );
}

const OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

/** Three-way choice for Settings → Profile (inside a SettingsSection, which supplies the legend). */
export function ThemeChoiceField() {
  const { choice, setChoice } = useTheme();
  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className="inline-flex rounded-md border border-gray-300 p-0.5 dark:border-gray-700"
    >
      {OPTIONS.map((option) => (
        <label
          key={option.value}
          className="cursor-pointer rounded px-3 py-1.5 text-sm has-[:checked]:bg-emerald-600 has-[:checked]:text-white has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-emerald-600"
        >
          <input
            type="radio"
            name="theme"
            value={option.value}
            checked={choice === option.value}
            onChange={() => setChoice(option.value)}
            className="sr-only"
          />
          {option.label}
        </label>
      ))}
    </div>
  );
}
