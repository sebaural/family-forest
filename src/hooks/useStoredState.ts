"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * State saved in localStorage under `key`. It starts from `fallback` (so the
 * server and first client render agree), then loads the saved value.
 */
export function useStoredState<T>(
  key: string,
  parse: (raw: string | null) => T,
  serialize: (value: T) => string = JSON.stringify,
) {
  const [value, setValue] = useState<T>(() => parse(null));
  useEffect(() => {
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
