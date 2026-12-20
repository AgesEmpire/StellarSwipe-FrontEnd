"use client";

import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";

/**
 * Top navigation bar.
 *
 * #1187 – hosts the dark/light theme toggle so the preference is reachable
 * from every page. The toggle itself syncs the `dark`/`light` class on
 * <html>, persists the choice to localStorage and falls back to the OS
 * `prefers-color-scheme` setting when no saved preference exists.
 */
export function Navbar() {
  return (
    <header className="sticky top-0 z-40 flex h-14 w-full items-center justify-between border-b border-border bg-background/80 px-4 backdrop-blur">
      <Link
        href="/"
        className="text-sm font-semibold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        StellarSwipe
      </Link>
      <nav aria-label="Primary" className="flex items-center gap-2">
        <ThemeToggle />
      </nav>
    </header>
  );
}
