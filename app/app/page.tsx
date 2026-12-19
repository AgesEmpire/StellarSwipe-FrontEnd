"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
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

const STALE_THRESHOLD_MS = 5 * 60 * 1000;

type Freshness = "fresh" | "stale" | "unknown";

interface Holding {
  id: string;
  symbol: string;
  balance: string;
  lastRefreshedAt?: string | number | Date | null;
}

interface BalanceSnapshot {
  date: string;
  currency: string;
  totalValue: number;
}

function getFreshness(lastRefreshedAt?: string | number | Date | null): {
  state: Freshness;
  label: string;
} {
  if (lastRefreshedAt == null) {
    return { state: "unknown", label: "Refresh time unknown" };
  }
  const ts = new Date(lastRefreshedAt).getTime();
  if (Number.isNaN(ts)) {
    return { state: "unknown", label: "Refresh time unknown" };
  }
  const age = Date.now() - ts;
  if (age > STALE_THRESHOLD_MS) {
    return { state: "stale", label: `Stale, last refreshed ${new Date(ts).toLocaleString()}` };
  }
  return { state: "fresh", label: `Fresh, last refreshed ${new Date(ts).toLocaleString()}` };
}

const FRESHNESS_STYLES: Record<Freshness, string> = {
  fresh: "text-emerald-400",
  stale: "text-amber-400",
  unknown: "text-slate-400",
};

function HoldingFreshness({ holding }: { holding: Holding }) {
  const { state, label } = getFreshness(holding.lastRefreshedAt);
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs ${FRESHNESS_STYLES[state]}`}
      data-freshness={state}
      title={label}
    >
      <span aria-hidden="true">
        {state === "fresh" ? "●" : state === "stale" ? "◐" : "○"}
      </span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

function PortfolioHoldings({ holdings }: { holdings: Holding[] }) {
  const [announcement, setAnnouncement] = useState("");
  const prevStates = useRef<Record<string, Freshness>>({});

  useEffect(() => {
    const changed: string[] = [];
    for (const h of holdings) {
      const { state } = getFreshness(h.lastRefreshedAt);
      if (prevStates.current[h.id] && prevStates.current[h.id] !== state) {
        changed.push(`${h.symbol} balance is now ${state}`);
      }
      prevStates.current[h.id] = state;
    }
    if (changed.length > 0) {
      setAnnouncement(changed.join(". "));
    }
  }, [holdings]);

  return (
    <section className="mt-6" aria-label="Portfolio holdings">
      <ul className="space-y-2">
        {holdings.map((holding) => (
          <li
            key={holding.id}
            className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/80 px-4 py-2"
          >
            <span className="font-medium">{holding.symbol}</span>
            <span className="flex items-center gap-2">
              <span>{holding.balance}</span>
              <HoldingFreshness holding={holding} />
            </span>
          </li>
        ))}
      </ul>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </section>
  );
}

function HistoricalBalanceSnapshot({ snapshots }: { snapshots: BalanceSnapshot[] }) {
  const [selectedDate, setSelectedDate] = useState("");

  const sortedSnapshots = useMemo(
    () => [...snapshots].sort((a, b) => a.date.localeCompare(b.date)),
    [snapshots],
  );

  const selectedSnapshot = useMemo(
    () => sortedSnapshots.find((snapshot) => snapshot.date === selectedDate),
    [sortedSnapshots, selectedDate],
  );

  const latestAvailableDate = sortedSnapshots[sortedSnapshots.length - 1]?.date;

  return (
    <section className="mt-6" aria-label="Historical balance snapshot">
      <div className="rounded-xl border border-white/10 bg-slate-950/80 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-200">Historical balance</h2>
          <label className="flex items-center gap-2 text-xs text-slate-400">
            <span>Date</span>
            <input
              type="date"
              value={selectedDate}
              max={latestAvailableDate}
              onChange={(event) => setSelectedDate(event.target.value)}
              className="rounded-md border border-white/10 bg-slate-900 px-2 py-1 text-xs text-slate-100"
              aria-label="Select historical balance date"
            />
          </label>
        </div>

        {!selectedDate ? (
          <p className="mt-3 text-xs text-slate-400">
            Select a prior date to inspect the portfolio value from available history.
          </p>
        ) : selectedSnapshot ? (
          <div className="mt-3 flex flex-wrap items-baseline gap-2">
            <span className="text-lg font-semibold text-slate-100">
              {selectedSnapshot.totalValue.toLocaleString(undefined, {
                style: "currency",
                currency: selectedSnapshot.currency,
              })}
            </span>
            <span className="text-xs text-slate-400">
              {selectedSnapshot.currency} on {selectedSnapshot.date}
            </span>
          </div>
        ) : (
          <p className="mt-3 text-xs text-amber-400" role="status">
            No historical balance is available for {selectedDate}. Today&apos;s value is not shown
            in its place.
          </p>
        )}
      </div>
    </section>
  );
}

export default function AppPage() {
  const [holdings] = useState<Holding[]>([]);
  const [balanceSnapshots] = useState<BalanceSnapshot[]>([]);

  return (
    <AppShell>
      <div className="space-y-4">
        <LiquidityManager />
        <SwapInterface />
        <Suspense fallback={<SignalFeedSkeleton />}>
          <SignalFeedServer />
        </Suspense>
      </div>
      <PortfolioHoldings holdings={holdings} />
      <HistoricalBalanceSnapshot snapshots={balanceSnapshots} />
      <section className="mt-6" aria-label="Transaction history">
        <TransactionHistory />
      </section>
    </AppShell>
  );
}
