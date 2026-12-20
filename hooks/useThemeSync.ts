"use client";

import { useEffect } from "react";
import { useThemeStore } from "@/store/useThemeStore";

/**
 * Applies the active theme class to <html> on every route, not only where the
 * ThemeToggle button is mounted, so toggles from the command palette or another
 * tab take effect immediately. Also follows OS colour-scheme changes while the
 * user has no explicit choice. Mounted once from Providers.
 */
export function useThemeSync() {
  const theme = useThemeStore((s) => s.theme);
  const hasExplicitChoice = useThemeStore((s) => s.hasExplicitChoice);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(theme);
  }, [theme]);

  useEffect(() => {
    if (hasExplicitChoice || typeof window === "undefined") return;

    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = (e: MediaQueryListEvent) => {
      useThemeStore.getState().setSystemTheme(e.matches ? "dark" : "light");
    };

    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }, [hasExplicitChoice]);
}
