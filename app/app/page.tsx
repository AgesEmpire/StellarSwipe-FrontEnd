"use client";

import { Suspense, lazy } from "react";
import { AppShell } from "@/components/AppShell";
import { SignalFeedServer } from "@/components/signal/SignalFeedServer";
import { SignalCardSkeleton } from "@/components/SignalCardSkeleton";
import { TransactionHistory } from "@/components/history/TransactionHistory";

const LiquidityManager = lazy(() => import("@/components/LiquidityManager"));
const SwapInterface = lazy(() => import("@/components/SwapInterface"));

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

function SwapPanelSkeleton() {
  return (
    <div
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6 space-y-4"
      role="status"
      aria-label="Loading swap interface"
    >
      <span className="sr-only">Loading swap interface…</span>
      <div className="h-10 w-full rounded-xl bg-white/5" />
      <div className="h-10 w-full rounded-xl bg-white/5" />
      <div className="h-12 w-full rounded-xl bg-white/5" />
    </div>
  );
}

export default function AppPage() {
  return (
    <AppShell>
      <div className="space-y-4">
        <Suspense fallback={<SwapPanelSkeleton />}>
          <LiquidityManager />
        </Suspense>
        <Suspense fallback={<SwapPanelSkeleton />}>
          <SwapInterface />
        </Suspense>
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
