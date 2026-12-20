"use client";

import { useEffect, useState } from "react";

/**
 * Returns `true` when the given CSS media query matches.
 *
 * On the server (SSR) the hook returns the provided `defaultValue`
 * (default `false`) so there is no hydration mismatch. Once mounted on the
 * client, the hook immediately syncs with the current `matchMedia` result and
 * subscribes to subsequent changes.
 *
 * @example
 * const isMobile = useMediaQuery("(max-width: 639px)");
 */
export function useMediaQuery(query: string, defaultValue = false): boolean {
  const [matches, setMatches] = useState(defaultValue);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }

    const mql = window.matchMedia(query);
    // Sync with the current value once we're on the client
    setMatches(mql.matches);

    const handler = (e: MediaQueryListEvent) => setMatches(e.matches);

    // Prefer the modern listener API, fall back to the legacy one for older browsers
    if (typeof mql.addEventListener === "function") {
      mql.addEventListener("change", handler);
      return () => mql.removeEventListener("change", handler);
    }

    mql.addListener(handler);
    return () => mql.removeListener(handler);
  }, [query]);

  return matches;
}