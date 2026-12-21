"use client";

import { useId, useState, type InputHTMLAttributes } from "react";

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type">;

/** A password field with a Show / Hide button inside it. Takes every `<input>` prop but `type`. */
export function PasswordInput({ id, className = "", ...props }: PasswordInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        {...props}
        id={inputId}
        type={visible ? "text" : "password"}
        className={`${className} pr-16 [&::-ms-reveal]:hidden`}
      />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        aria-controls={inputId}
        // The name stays the same; aria-pressed tells screen readers whether it's on.
        aria-label="Show password"
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 px-3 text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400"
      >
        {visible ? "Hide" : "Show"}
      </button>
    </div>
  );
}
