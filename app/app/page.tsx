"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { SignalFeedServer } from "@/components/signal/SignalFeedServer";
import { SignalCardSkeleton } from "@/components/SignalCardSkeleton";
import { TransactionHistory } from "@/components/history/TransactionHistory";

function SignalFeedSkeleton() {
  return (
    <div
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6 space-y-4"
      role="status"
      aria-label="Loading signal feed"
    >
      <span className="sr-only">Loading signal feed…</span>
      {Array.from({ length: 3 }).map((_, i) => (
        <SignalCardSkeleton key={i} />
      ))}
    </div>
  );
}

function TrailingExitThresholdControl() {
  const [threshold, setThreshold] = useState<string>("");
  const trailingExecutionSupported = false;

  const parsedThreshold = useMemo(() => {
    const value = Number(threshold);
    return Number.isFinite(value) && value > 0 ? value : null;
  }, [threshold]);

  return (
    <section
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6 space-y-3"
      aria-label="Trailing exit threshold"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-white">
          Trailing exit threshold
        </h2>
        {!trailingExecutionSupported && (
          <span className="rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-xs font-medium text-amber-300">
            Unavailable
          </span>
        )}
      </div>
      <p className="text-xs text-slate-400">
        Set a percentage below the position&apos;s peak price. If the price
        drops by this percentage from its peak, the copied position is closed
        automatically.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label
          htmlFor="trailing-exit-threshold"
          className="text-xs text-slate-300"
        >
          Threshold (%)
        </label>
        <input
          id="trailing-exit-threshold"
          type="number"
          min={0}
          max={100}
          step={0.1}
          inputMode="decimal"
          value={threshold}
          onChange={(e) => setThreshold(e.target.value)}
          disabled={!trailingExecutionSupported}
          placeholder="e.g. 5"
          className="w-24 rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-sm text-white placeholder:text-slate-500 disabled:cursor-not-allowed disabled:opacity-50"
        />
        <span className="text-xs text-slate-400">
          {parsedThreshold !== null
            ? `Closes when price falls ${parsedThreshold}% from peak`
            : "Enter a percentage to preview behavior"}
        </span>
      </div>
      {!trailingExecutionSupported && (
        <p className="text-xs text-amber-300/80">
          Trailing exit execution is not supported for copied positions yet, so
          this control is currently unavailable.
        </p>
      )}
    </section>
  );
}

export default function AppPage() {
  return (
    <AppShell>
      <div className="space-y-4">
        <LiquidityManager />
        <SwapInterface />
        <TrailingExitThresholdControl />
        <Suspense fallback={<SignalFeedSkeleton />}>
          <SignalFeedServer />
        </Suspense>
      </div>
      <section className="mt-6" aria-label="Transaction history">
        <TransactionHistory />
      </section>
    </AppShell>
  );
}
