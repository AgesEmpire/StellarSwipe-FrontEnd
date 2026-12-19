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

type CopyRuleActivity = {
  id: string;
  timestamp: string;
  setting: string;
  before?: string;
  after?: string;
};

const COPY_RULE_ACTIVITY: CopyRuleActivity[] = [
  {
    id: "1",
    timestamp: "2024-06-01T09:15:00Z",
    setting: "Max allocation per provider",
    before: "25%",
    after: "45%",
  },
  {
    id: "2",
    timestamp: "2024-06-02T14:30:00Z",
    setting: "Auto-copy new signals",
    before: "Off",
    after: "On",
  },
  {
    id: "3",
    timestamp: "2024-06-03T18:45:00Z",
    setting: "Risk multiplier",
    after: "1.5x",
  },
];

function CopyRuleActivityLog() {
  const [activeIndex, setActiveIndex] = useState(0);
  const sortedActivity = useMemo(
    () =>
      [...COPY_RULE_ACTIVITY].sort(
        (a, b) =>
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
      ),
    [],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLUListElement>) => {
      if (sortedActivity.length === 0) return;
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((prev) => Math.min(prev + 1, sortedActivity.length - 1));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((prev) => Math.max(prev - 1, 0));
      } else if (event.key === "Home") {
        event.preventDefault();
        setActiveIndex(0);
      } else if (event.key === "End") {
        event.preventDefault();
        setActiveIndex(sortedActivity.length - 1);
      }
    },
    [sortedActivity.length],
  );

  return (
    <section
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6"
      aria-label="Copy automation rule activity log"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-white">
          Copy automation activity
        </h2>
        <p className="text-sm text-slate-400">
          Chronological record of rule changes
        </p>
      </div>

      {sortedActivity.length === 0 ? (
        <p className="text-sm text-slate-400" role="status">
          No copy automation rule changes yet.
        </p>
      ) : (
        <ul
          className="space-y-2"
          role="list"
          tabIndex={0}
          aria-label="Copy automation rule changes"
          onKeyDown={handleKeyDown}
        >
          {sortedActivity.map((entry, index) => (
            <li
              key={entry.id}
              tabIndex={-1}
              aria-current={index === activeIndex ? "true" : undefined}
              className={`rounded-2xl border p-3 text-sm transition-colors ${
                index === activeIndex
                  ? "border-sky-500/60 bg-sky-500/10"
                  : "border-white/10 bg-slate-900/60"
              }`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium text-white">{entry.setting}</span>
                <time
                  dateTime={entry.timestamp}
                  className="text-xs text-slate-400"
                >
                  {new Date(entry.timestamp).toLocaleString()}
                </time>
              </div>
              {(entry.before !== undefined || entry.after !== undefined) && (
                <p className="mt-1 text-slate-300">
                  {entry.before !== undefined ? (
                    <span className="text-slate-400">{entry.before}</span>
                  ) : (
                    <span className="text-slate-500">—</span>
                  )}
                  {" → "}
                  {entry.after !== undefined ? (
                    <span className="text-white">{entry.after}</span>
                  ) : (
                    <span className="text-slate-500">—</span>
                  )}
                </p>
              )}
            </li>
          ))}
        </ul>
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
        <CopyAllocationChart />
        <CopyRuleActivityLog />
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
