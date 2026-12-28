"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * State saved in localStorage under `key`. It starts from `fallback` (so the
 * server and first client render agree), then loads the saved value.
 * With a null key nothing is read or saved: the state lasts for the visit.
 */
export function useStoredState<T>(
  key: string | null,
  parse: (raw: string | null) => T,
  serialize: (value: T) => string = JSON.stringify,
) {
  const [value, setValue] = useState<T>(() => parse(null));
  useEffect(() => {
    if (key === null) return;
    try {
      setValue(parse(window.localStorage.getItem(key)));
    } catch {
      // Storage blocked: defaults for this visit.
    }
    // parse is expected to be stable (module level).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const update = useCallback(
    (next: T | ((previous: T) => T)) => {
      setValue((previous) => {
        const resolved = typeof next === "function" ? (next as (previous: T) => T)(previous) : next;
        if (key === null) return resolved;
        try {
          window.localStorage.setItem(key, serialize(resolved));
        } catch {
          // Not saved; still applies for this visit.
        }
        return resolved;
      });
    },
    [key, serialize],
  );
  return [value, update] as const;
}
