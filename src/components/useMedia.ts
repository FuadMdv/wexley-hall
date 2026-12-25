"use client";

import { useCallback, useSyncExternalStore } from "react";

/** True while the window matches the query. The server cannot know, so it draws the page as if it did not. */
export function useMedia(query: string) {
  const subscribe = useCallback((onChange: () => void) => {
    const media = window.matchMedia(query);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}
