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

type FollowedProvider = {
  id: string;
  name: string;
  /** Current copy capital deployed with this provider, in USD. */
  currentUsage: number | null;
};

const COPY_CAPITAL_TOTAL = 10_000;

const INITIAL_FOLLOWED_PROVIDERS: FollowedProvider[] = [
  { id: "provider-1", name: "Provider 1", currentUsage: 1_250 },
  { id: "provider-2", name: "Provider 2", currentUsage: null },
];

function CopyAllocationLimits() {
  const [providers] = useState<FollowedProvider[]>(INITIAL_FOLLOWED_PROVIDERS);
  const [limits, setLimits] = useState<Record<string, string>>(() =>
    Object.fromEntries(INITIAL_FOLLOWED_PROVIDERS.map((p) => [p.id, ""]))
  );

  const handleLimitChange = useCallback((id: string, value: string) => {
    setLimits((prev) => ({ ...prev, [id]: value }));
  }, []);

  const parsedLimits = useMemo(() => {
    const result: Record<string, number | null> = {};
    for (const provider of providers) {
      const raw = limits[provider.id]?.trim() ?? "";
      const parsed = Number(raw);
      result[provider.id] =
        raw !== "" && Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
    }
    return result;
  }, [limits, providers]);

  const totalAllocated = useMemo(
    () =>
      Object.values(parsedLimits).reduce<number>(
        (sum, value) => sum + (value ?? 0),
        0
      ),
    [parsedLimits]
  );

  return (
    <section
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6 space-y-4"
      aria-label="Copy allocation limits"
    >
      <header className="space-y-1">
        <h2 className="text-lg font-semibold text-white">
          Copy allocation limits
        </h2>
        <p className="text-sm text-slate-400">
          Assign a maximum amount of copy capital to each followed provider.
          Total allocated: ${totalAllocated.toLocaleString()} of $
          {COPY_CAPITAL_TOTAL.toLocaleString()}.
        </p>
      </header>
      <ul className="space-y-3">
        {providers.map((provider) => {
          const limit = parsedLimits[provider.id];
          const usage = provider.currentUsage;
          const overLimit =
            usage !== null && limit !== null && usage > limit;
          return (
            <li
              key={provider.id}
              className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-white">{provider.name}</span>
                <label className="flex items-center gap-2 text-sm text-slate-300">
                  <span>Limit (USD)</span>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    value={limits[provider.id] ?? ""}
                    onChange={(e) =>
                      handleLimitChange(provider.id, e.target.value)
                    }
                    placeholder="No limit"
                    aria-label={`Copy allocation limit for ${provider.name}`}
                    className="w-28 rounded-lg border border-white/10 bg-slate-950/80 px-2 py-1 text-right text-white"
                  />
                </label>
              </div>
              <div className="text-sm">
                {usage === null ? (
                  <span className="text-amber-400">
                    Position data unavailable — current usage cannot be shown.
                  </span>
                ) : (
                  <span className={overLimit ? "text-rose-400" : "text-slate-300"}>
                    Current usage: ${usage.toLocaleString()}
                    {limit !== null
                      ? ` of $${limit.toLocaleString()} limit`
                      : " (no limit set)"}
                    {overLimit ? " — over limit" : ""}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function AppPage() {
  return (
    <AppShell>
      <div className="space-y-4">
        <LiquidityManager />
        <SwapInterface />
        <CopyAllocationLimits />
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
