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

type CopyAllocation = {
  provider: string;
  allocation: number | null;
};

const COPY_ALLOCATIONS: CopyAllocation[] = [
  { provider: "Alpha Trader", allocation: 45 },
  { provider: "Momentum Fund", allocation: 30 },
  { provider: "Value Partners", allocation: 15 },
  { provider: "Unavailable Provider", allocation: null },
];

function CopyAllocationChart() {
  const knownTotal = COPY_ALLOCATIONS.reduce(
    (sum, item) => sum + (item.allocation ?? 0),
    0,
  );
  const hasUnavailable = COPY_ALLOCATIONS.some(
    (item) => item.allocation === null,
  );

  return (
    <section
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6"
      aria-label="Copy allocation across followed providers"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-white">
          Copy allocation
        </h2>
        <p className="text-sm text-slate-400">
          Known total: {knownTotal}%
          {hasUnavailable ? " (excludes unavailable providers)" : ""}
        </p>
      </div>

      <div
        className="flex h-6 w-full overflow-hidden rounded-full bg-slate-800"
        role="img"
        aria-label={`Copy allocation chart. Known total ${knownTotal}%${
          hasUnavailable ? ", with unavailable providers excluded" : ""
        }.`}
      >
        {COPY_ALLOCATIONS.map((item, index) => {
          if (item.allocation === null) return null;
          const colors = [
            "bg-sky-500",
            "bg-emerald-500",
            "bg-amber-500",
            "bg-violet-500",
          ];
          return (
            <div
              key={item.provider}
              className={colors[index % colors.length]}
              style={{ width: `${item.allocation}%` }}
              title={`${item.provider}: ${item.allocation}%`}
            />
          );
        })}
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[320px] text-left text-sm">
          <caption className="sr-only">
            Copy allocation across followed providers
          </caption>
          <thead>
            <tr className="border-b border-white/10 text-slate-400">
              <th scope="col" className="py-2 pr-4 font-medium">
                Provider
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Allocation
              </th>
            </tr>
          </thead>
          <tbody>
            {COPY_ALLOCATIONS.map((item) => (
              <tr
                key={item.provider}
                className="border-b border-white/5 last:border-0"
              >
                <th scope="row" className="py-2 pr-4 font-normal text-white">
                  {item.provider}
                </th>
                <td className="py-2 text-right text-slate-300">
                  {item.allocation === null
                    ? "Unavailable"
                    : `${item.allocation}%`}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="text-slate-400">
              <th scope="row" className="py-2 pr-4 font-medium">
                Known total
              </th>
              <td className="py-2 text-right font-medium">
                {knownTotal}%
                {hasUnavailable ? " (excludes unavailable)" : ""}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

export default function AppPage() {
  return (
    <AppShell>
      <div className="space-y-4">
        <LiquidityManager />
        <SwapInterface />
        <CopyAllocationChart />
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
