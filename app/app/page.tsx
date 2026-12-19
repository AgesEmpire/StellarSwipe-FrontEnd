"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { SignalFeedServer } from "@/components/signal/SignalFeedServer";
import { SignalCardSkeleton } from "@/components/SignalCardSkeleton";
import { TransactionHistory } from "@/components/history/TransactionHistory";

const BUDGET_STORAGE_KEY = "copy-trading-daily-budget";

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

function getNextResetTime(now: Date): Date {
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  return next;
}

function formatDuration(ms: number): string {
  if (ms <= 0) return "0m";
  const totalMinutes = Math.floor(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

function DailyCopyTradingBudget() {
  const [budgetInput, setBudgetInput] = useState<string>("");
  const [budget, setBudget] = useState<number | null>(null);
  const [spentToday, setSpentToday] = useState<number | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(BUDGET_STORAGE_KEY);
      if (stored !== null) {
        const parsed = Number(stored);
        if (Number.isFinite(parsed) && parsed >= 0) {
          setBudget(parsed);
          setBudgetInput(String(parsed));
        }
      }
    } catch {
      // ignore storage access errors
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const handleSaveBudget = useCallback(() => {
    const parsed = Number(budgetInput);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    setBudget(parsed);
    try {
      window.localStorage.setItem(BUDGET_STORAGE_KEY, String(parsed));
    } catch {
      // ignore storage access errors
    }
  }, [budgetInput]);

  const resetTime = useMemo(() => getNextResetTime(now), [now]);
  const timeUntilReset = useMemo(
    () => formatDuration(resetTime.getTime() - now.getTime()),
    [resetTime, now]
  );

  const remaining =
    budget !== null && spentToday !== null ? budget - spentToday : null;

  return (
    <section
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6 space-y-4"
      aria-label="Daily copy-trading budget"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-white">
          Daily copy-trading budget
        </h2>
        <span className="text-xs text-slate-400">
          Resets in {timeUntilReset}
        </span>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          Daily budget
          <input
            type="number"
            min={0}
            step="any"
            inputMode="decimal"
            value={budgetInput}
            onChange={(e) => setBudgetInput(e.target.value)}
            placeholder="Set a daily budget"
            className="w-40 rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-white/30"
          />
        </label>
        <button
          type="button"
          onClick={handleSaveBudget}
          className="rounded-lg border border-white/10 bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/20"
        >
          Save budget
        </button>
      </div>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
          <dt className="text-xs text-slate-400">Budget</dt>
          <dd className="mt-1 text-sm font-semibold text-white">
            {budget !== null ? budget.toLocaleString() : "Not set"}
          </dd>
        </div>
        <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
          <dt className="text-xs text-slate-400">Committed today</dt>
          <dd className="mt-1 text-sm font-semibold text-white">
            {spentToday !== null ? spentToday.toLocaleString() : "Unavailable"}
          </dd>
        </div>
        <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3">
          <dt className="text-xs text-slate-400">Remaining</dt>
          <dd className="mt-1 text-sm font-semibold text-white">
            {remaining !== null ? remaining.toLocaleString() : "Unavailable"}
          </dd>
        </div>
      </dl>
    </section>
  );
}

export default function AppPage() {
  return (
    <AppShell>
      <div className="space-y-4">
        <DailyCopyTradingBudget />
        <LiquidityManager />
        <SwapInterface />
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
