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

const STALE_THRESHOLD_MS = 5 * 60 * 1000;

type Freshness = "fresh" | "stale" | "unknown";

interface Holding {
  id: string;
  symbol: string;
  balance: string;
  lastRefreshedAt?: string | number | Date | null;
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

export default function AppPage() {
  const [holdings] = useState<Holding[]>([]);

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
      <section className="mt-6" aria-label="Transaction history">
        <TransactionHistory />
      </section>
    </AppShell>
  );
}
