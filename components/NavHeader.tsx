"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { KeyboardShortcutsButton } from "@/components/KeyboardShortcutsButton";
import { KeyboardShortcutsHelpModal } from "@/components/KeyboardShortcutsHelpModal";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/app", label: "Signals" },
] as const;

function isActiveRoute(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function NavHeader() {
  const pathname = usePathname();
  const [showKeyboardHelp, setShowKeyboardHelp] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  // Close the mobile menu whenever the route changes
  useEffect(() => {
    setMobileMenuOpen(false);
    setUserMenuOpen(false);
  }, [pathname]);

  // Close the mobile menu on Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  // Register keyboard shortcut for "?" to toggle the help modal
  useKeyboardShortcuts([
    {
      key: "?",
      callback: () => setShowKeyboardHelp((open) => !open),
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
            {NAV_LINKS.map((link) => {
              const active = isActiveRoute(pathname, link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "text-sm font-medium transition-colors hover:text-accent-primary",
                    active ? "text-accent-primary" : "text-foreground-muted"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
            <div className="flex items-center gap-2 border-l border-border pl-4">
              <KeyboardShortcutsButton
                onClick={() => setShowKeyboardHelp(true)}
              />
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((open) => !open)}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                  aria-controls="user-menu"
                  aria-label="Open user menu"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-foreground/5 text-foreground-muted transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <User size={18} aria-hidden="true" />
                </button>
                {userMenuOpen && (
                  <div
                    id="user-menu"
                    role="menu"
                    className="absolute right-0 mt-2 w-44 rounded-lg border border-border bg-background p-1 shadow-lg"
                  >
                    <Link
                      href="/app"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex min-h-9 items-center rounded-md px-3 text-sm text-foreground-muted transition-colors hover:bg-foreground/10 hover:text-foreground"
                    >
                      Dashboard
                    </Link>
                    <Link
                      href="/"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex min-h-9 items-center rounded-md px-3 text-sm text-foreground-muted transition-colors hover:bg-foreground/10 hover:text-foreground"
                    >
                      Home
                    </Link>
                  </div>
                )}
              </div>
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
              {NAV_LINKS.map((link) => {
                const active = isActiveRoute(pathname, link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors hover:bg-foreground/10",
                      active ? "text-accent-primary" : "text-foreground-muted"
                    )}
                  >
                    {link.label}
                  </Link>
                );
              })}
              <div className="flex min-h-11 items-center gap-2 px-3">
                <span
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-foreground/5 text-foreground-muted"
                  aria-hidden="true"
                >
                  <User size={18} />
                </span>
                <span className="text-sm font-medium text-foreground-muted">
                  Account
                </span>
              </div>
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
    </>
  );
}
