"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useToastStore, type ToastMessage } from "@/store/useToastStore";
import { cn } from "@/lib/utils";

const toneStyles: Record<ToastMessage["tone"], string> = {
  success:
    "border-accent-success/30 bg-accent-success/10 text-foreground shadow-sm",
  error:
    "border-accent-danger/30  bg-accent-danger/10  text-foreground shadow-sm",
  warning:
    "border-accent-warning/30 bg-accent-warning/10 text-foreground shadow-sm",
  info: "border-accent-sky/30     bg-accent-sky/10     text-foreground shadow-sm",
};

const toneIcons: Record<ToastMessage["tone"], typeof CheckCircle2> = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

const toneBarStyles: Record<ToastMessage["tone"], string> = {
  success: "bg-accent-success",
  error: "bg-accent-danger",
  warning: "bg-accent-warning",
  info: "bg-accent-sky",
};

const MAX_VISIBLE_TOASTS = 3;
const DEFAULT_DURATION_MS = 5000;

/**
 * ToastProvider — renders the app's global toast notification stack.
 *
 * Reads from `useToastStore` and renders animated toast cards in a fixed
 * overlay. Toasts appear at the bottom of the screen on mobile and at the
 * top-right on larger viewports. Each toast is dismissed via its close button
 * or automatically after its configured `duration`.
 *
 * Four visual tones are supported:
 * - `success` — green, confirms a completed action (e.g. trade submitted)
 * - `error` — red, signals a failure (e.g. network error)
 * - `warning` — yellow, flags something that needs attention
 * - `info` — blue, communicates neutral information (e.g. demo mode active)
 *
 * At most three toasts are visible at once; older toasts stay queued in the
 * store and appear as newer ones are dismissed.
 *
 * Mount once in the app root (e.g. `app/layout.tsx`); do **not** nest
 * multiple instances.
 *
 * Toast messages are queued via `useToastStore`:
 * ```ts
 * import { useToastStore } from "@/store/useToastStore";
 *
 * const { push } = useToastStore();
 *
 * // Success toast with optional description and link
 * push({
 *   tone: "success",
 *   title: "Trade confirmed",
 *   description: "Your XLM order was submitted.",
 *   link: { href: "https://stellar.expert/...", label: "View on Explorer" },
 * });
 *
 * // Error toast
 * push({ tone: "error", title: "Network error", description: "Check your connection." });
 * ```
 *
 * @see {@link https://storybook.stellarswipe.dev/?path=/docs/ui-toastprovider--docs Storybook — ToastProvider}
 */
export function ToastProvider() {
  const prefersReducedMotion = useReducedMotion();
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);
  const pause = useToastStore((state) => state.pause);
  const resume = useToastStore((state) => state.resume);

  // Only the newest three toasts are rendered; older ones remain queued.
  const visibleToasts = toasts.slice(-MAX_VISIBLE_TOASTS);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-toast flex w-full max-w-[min(92vw,420px)] flex-col items-end gap-3 px-4 sm:px-0"
    >
      <AnimatePresence initial={false} mode="popLayout">
        {visibleToasts.map((toast) => {
          const Icon = toneIcons[toast.tone];
          const ariaLive = toast.tone === "error" ? "assertive" : "polite";
          const duration = toast.duration ?? DEFAULT_DURATION_MS;

          return (
            <motion.div
              key={toast.id}
              layout
              initial={prefersReducedMotion ? false : { opacity: 0, x: 48, scale: 0.98 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, x: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: 48, scale: 0.98 }}
              transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.25, ease: "easeOut" }}
              role={toast.tone === "error" ? "alert" : "status"}
              aria-live={ariaLive}
              onMouseEnter={() => pause(toast.id)}
              onMouseLeave={() => resume(toast.id)}
              onFocus={() => pause(toast.id)}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  resume(toast.id);
                }
              }}
              aria-atomic="true"
              className={cn(
                "pointer-events-auto relative w-full overflow-hidden break-words rounded-2xl border p-4 shadow-lg",
                toneStyles[toast.tone]
              )}
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-foreground/10 text-current shadow-sm">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{toast.title}</p>
                  {toast.description ? (
                    <p className="mt-1 text-sm leading-5 text-current/90">
                      {toast.description}
                    </p>
                  ) : null}
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-medium">
                    {toast.link ? (
                      <a
                        href={toast.link.href}
                        className="underline underline-offset-2 hover:opacity-75 transition-opacity"
                      >
                        {toast.link.label} →
                      </a>
                    ) : null}
                    {toast.action ? (
                      <button
                        type="button"
                        onClick={() => {
                          toast.action?.onClick();
                          dismiss(toast.id);
                        }}
                        className="rounded-full border border-current/20 px-2.5 py-1 text-current hover:bg-current/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/50"
                      >
                        {toast.action.label}
                      </button>
                    ) : null}
                  </div>
                </div>

                <button
                  type="button"
                  aria-label="Dismiss notification"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-current transition hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current/50"
                  onClick={() => dismiss(toast.id)}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <motion.div
                aria-hidden="true"
                className={cn(
                  "absolute bottom-0 left-0 h-1 origin-left rounded-b-2xl",
                  toneBarStyles[toast.tone]
                )}
                initial={prefersReducedMotion ? false : { scaleX: 1 }}
                animate={prefersReducedMotion ? { scaleX: 1 } : { scaleX: 0 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { duration: duration / 1000, ease: "linear" }
                }
              />
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
