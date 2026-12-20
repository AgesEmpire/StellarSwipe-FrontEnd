"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { SignalFeedServer } from "@/components/signal/SignalFeedServer";
import { SignalCardSkeleton } from "@/components/SignalCardSkeleton";
import { TransactionHistory } from "@/components/history/TransactionHistory";
import { TokenSwapModal } from "@/components/trade/TokenSwapModal";
import { Button } from "@/components/ui/button";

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

  const [holdings] = useState<Holding[]>([]);
  const [balanceSnapshots] = useState<BalanceSnapshot[]>([]);
  const [signalFeedKey] = useState(0);
  );
}

export default function AppPage() {
  const [holdings] = useState<Holding[]>([]);
  const [balanceSnapshots] = useState<BalanceSnapshot[]>([]);
  const [signalFeedKey] = useState(0);

  return (
    <AppShell>
      <div className="space-y-4">
        <LiquidityManager />
        <SwapInterface />
        <CopyAllocationChart />
        <CopyRuleActivityLog />
        <Suspense fallback={null}>
          <SwapLauncher />
        </Suspense>
        <Suspense fallback={<SignalFeedSkeleton />} key={signalFeedKey}>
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
