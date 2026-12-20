"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { KeyboardShortcutsButton } from "@/components/KeyboardShortcutsButton";
import { KeyboardShortcutsHelpModal } from "@/components/KeyboardShortcutsHelpModal";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { CommandPalette } from "@/components/CommandPalette";
import { useThemeStore } from "@/store/useThemeStore";

export function NavHeader() {
  const pathname = usePathname();
  const [showKeyboardHelp, setShowKeyboardHelp] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showTokenSearch, setShowTokenSearch] = useState(false);
  const { toggle: toggleTheme } = useThemeStore();

  // Close the mobile menu whenever the route changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Power-user keyboard shortcuts (#1199).
  // Disabled automatically while focus is inside an input/textarea/select
  // (handled centrally in useKeyboardShortcuts).
  useKeyboardShortcuts([
    {
      key: "?",
      callback: () => setShowKeyboardHelp((open) => !open),
    },
    {
      // "/" opens the token/command search modal
      key: "/",
      callback: () => setShowTokenSearch(true),
    },
    {
      // "S" focuses the swap amount input if a swap surface is mounted
      key: "s",
      callback: () => {
        const input = document.getElementById("swap-amount-input");
        if (input instanceof HTMLElement) input.focus();
      },
    },
    {
      // "T" toggles light/dark theme
      key: "t",
      callback: () => toggleTheme(),
    },
  ]);

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 z-sticky border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link
            href="/"
            className="text-lg font-bold tracking-tight text-foreground hover:text-accent-primary transition-colors"
          >
            StellarSwipe
          </Link>

          <div className="hidden items-center gap-4 md:flex">
            <Link
              href="/"
              className={cn(
                "text-sm font-medium transition-colors hover:text-accent-primary",
                pathname === "/" ? "text-accent-primary" : "text-foreground-muted"
              )}
            >
              Home
            </Link>
            <Link
              href="/app"
              className={cn(
                "text-sm font-medium transition-colors hover:text-accent-primary",
                pathname === "/app"
                  ? "text-accent-primary"
                  : "text-foreground-muted"
              )}
            >
              Signals
            </Link>
            <Link
              href="/watchlist"
              className={cn(
                "text-sm font-medium transition-colors hover:text-accent-primary",
                pathname === "/watchlist"
                  ? "text-accent-primary"
                  : "text-foreground-muted"
              )}
            >
              Watchlist
            </Link>
            <div className="flex items-center gap-2 border-l border-border pl-4">
              <KeyboardShortcutsButton
                onClick={() => setShowKeyboardHelp(true)}
              />
            </div>
          </div>

          {/* Mobile menu toggle — 44px touch target */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-menu"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-foreground-muted transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
          >
            {mobileMenuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>

        {/* Mobile navigation panel */}
        {mobileMenuOpen && (
          <div
            id="mobile-nav-menu"
            className="border-t border-border px-4 pb-3 pt-2 md:hidden"
          >
            <div className="flex flex-col gap-1">
              <Link
                href="/"
                className={cn(
                  "flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors hover:bg-foreground/10",
                  pathname === "/" ? "text-accent-primary" : "text-foreground-muted"
                )}
              >
                Home
              </Link>
              <Link
                href="/app"
                className={cn(
                  "flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors hover:bg-foreground/10",
                  pathname === "/app" ? "text-accent-primary" : "text-foreground-muted"
                )}
              >
                Signals
              </Link>
              <Link
                href="/watchlist"
                className={cn(
                  "flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors hover:bg-foreground/10",
                  pathname === "/watchlist" ? "text-accent-primary" : "text-foreground-muted"
                )}
              >
                Watchlist
              </Link>
              <div className="flex min-h-11 items-center px-3">
                <KeyboardShortcutsButton
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowKeyboardHelp(true);
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </nav>

      <KeyboardShortcutsHelpModal
        open={showKeyboardHelp}
        onClose={() => setShowKeyboardHelp(false)}
      />

      <CommandPalette
        open={showTokenSearch}
        onClose={() => setShowTokenSearch(false)}
      />
    </>
  );
}
