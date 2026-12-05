import { useCallback, useState } from "react";

/**
 * useState that survives reloads by mirroring the value to localStorage.
 * Falls back to in-memory state when storage is unavailable (private mode, quota exceeded).
 */
export function usePersistentState<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? initialValue : (JSON.parse(raw) as T);
    } catch {
      return initialValue;
    }
  });

  const set = useCallback(
    (next: T) => {
      setValue(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Keep working in memory
      }
    },
    [key],
  );

  return [value, set] as const;
}
