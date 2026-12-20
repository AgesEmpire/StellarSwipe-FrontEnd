import { cn } from "@/lib/utils";

/**
 * Skeleton placeholders for card, profile, chat list and match list views.
 * Each mirrors the shape of its loaded counterpart so swapping in real data
 * causes no layout shift. All use the shared `skeleton-shimmer` utility
 * (globals.css), which also respects prefers-reduced-motion.
 */

interface SkeletonProps {
  className?: string;
}

export function CardSkeleton({ className }: SkeletonProps = {}) {
  return (
    <div
      className={cn(
        "skeleton-shimmer w-full rounded-2xl border border-border bg-surface p-4 space-y-3",
        className
      )}
      role="status"
      aria-label="Loading card"
    >
      <span className="sr-only">Loading card…</span>
      <div aria-hidden="true" className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="h-4 w-28 rounded bg-surface-high" />
          <div className="h-5 w-14 rounded-full bg-surface-high" />
        </div>
        <div className="h-3 w-full rounded bg-surface-high" />
        <div className="h-3 w-3/4 rounded bg-surface-high" />
      </div>
    </div>
  );
}

export function ProfileSkeleton({ className }: SkeletonProps = {}) {
  return (
    <div
      className={cn(
        "skeleton-shimmer w-full rounded-2xl border border-border bg-surface p-5 space-y-4",
        className
      )}
      role="status"
      aria-label="Loading profile"
    >
      <span className="sr-only">Loading profile…</span>
      <div aria-hidden="true" className="space-y-4">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 shrink-0 rounded-full bg-surface-high" />
          <div className="flex-1 space-y-2">
            <div className="h-5 w-36 rounded bg-surface-high" />
            <div className="h-3 w-24 rounded bg-surface-high" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="space-y-1.5">
              <div className="h-3 w-14 rounded bg-surface-high" />
              <div className="h-4 w-10 rounded bg-surface-high" />
            </div>
          ))}
        </div>
        <div className="h-3 w-full rounded bg-surface-high" />
        <div className="h-3 w-5/6 rounded bg-surface-high" />
      </div>
    </div>
  );
}

export function ChatListSkeleton({
  count = 5,
  className,
}: SkeletonProps & { count?: number } = {}) {
  return (
    <div
      className={cn("w-full divide-y divide-border", className)}
      role="status"
      aria-label="Loading chats"
    >
      <span className="sr-only">Loading chats…</span>
      <div aria-hidden="true">
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            className="skeleton-shimmer flex items-center gap-3 px-4 py-3"
          >
            <div className="h-10 w-10 shrink-0 rounded-full bg-surface-high" />
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="h-4 w-32 rounded bg-surface-high" />
                <div className="h-3 w-10 rounded bg-surface-high" />
              </div>
              <div className="h-3 w-2/3 rounded bg-surface-high" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MatchListSkeleton({
  count = 4,
  className,
}: SkeletonProps & { count?: number } = {}) {
  return (
    <div
      className={cn("w-full space-y-3", className)}
      role="status"
      aria-label="Loading matches"
    >
      <span className="sr-only">Loading matches…</span>
      <div aria-hidden="true" className="space-y-3">
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            className="skeleton-shimmer flex items-center gap-3 rounded-2xl border border-border bg-surface p-3"
          >
            <div className="h-12 w-12 shrink-0 rounded-full bg-surface-high" />
            <div className="flex-1 min-w-0 space-y-2">
              <div className="h-4 w-28 rounded bg-surface-high" />
              <div className="h-3 w-20 rounded bg-surface-high" />
            </div>
            <div className="h-6 w-12 shrink-0 rounded-full bg-surface-high" />
          </div>
        ))}
      </div>
    </div>
  );
}
