"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import { useWallet } from "@/hooks/useWallet";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";

interface MobileDrawerProps {
  links: { href: string; label: string }[];
}

const FOCUSABLE =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Slide-in navigation drawer for viewports below 768px (#1189). */
export function MobileDrawer({ links }: MobileDrawerProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname() ?? "/";
  const { connected, publicKey, disconnect } = useWallet();
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    panel?.querySelector<HTMLElement>(FOCUSABLE)?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        return;
      }
      if (e.key !== "Tab" || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const trigger = triggerRef.current;
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
      trigger?.focus();
    };
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open navigation menu"
        aria-expanded={open}
        aria-controls="mobile-drawer"
        className="flex min-h-11 min-w-11 items-center justify-center rounded-md text-foreground-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>

      <div
        className={cn(
          "fixed inset-0 z-50 bg-black/50 transition-opacity duration-300 motion-reduce:transition-none",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={close}
        aria-hidden="true"
        data-testid="mobile-drawer-backdrop"
      />

      <div
        id="mobile-drawer"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        aria-hidden={!open}
        inert={!open || undefined}
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-border bg-background shadow-xl transition-transform duration-300 ease-out motion-reduce:transition-none",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-border px-4">
          <span className="font-bold text-foreground">StellarSwipe</span>
          <button
            type="button"
            onClick={close}
            aria-label="Close navigation menu"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-md text-foreground-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <ul className="flex-1 overflow-y-auto p-2" role="list">
          {links.map(({ href, label }) => {
            const active =
              href === "/"
                ? pathname === "/"
                : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={close}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center rounded-md px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary",
                    active
                      ? "bg-surface-high/60 font-medium text-foreground"
                      : "text-foreground-muted hover:bg-surface-high/40 hover:text-foreground",
                  )}
                >
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="space-y-3 border-t border-border p-4">
          <div className="flex items-center justify-between text-sm text-foreground-muted">
            <span>Theme</span>
            <ThemeToggle />
          </div>
          {connected && publicKey ? (
            <div className="space-y-2">
              <p
                className="truncate font-mono text-xs text-foreground"
                title={publicKey}
              >
                {publicKey.slice(0, 6)}…{publicKey.slice(-6)}
              </p>
              <button
                type="button"
                onClick={() => {
                  disconnect();
                  close();
                }}
                className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-sm text-red-400 hover:bg-surface-high/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Disconnect
              </button>
            </div>
          ) : (
            <p className="text-xs text-foreground-muted">
              Wallet not connected
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
