"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { RouteBreadcrumb } from "@/components/RouteBreadcrumb";
import { PnLShareCardGenerator } from "@/components/analytics/PnLShareCardGenerator";
import { SavedViewTabs } from "@/components/analytics/SavedViewTabs";
import { PeriodComparisonWidget } from "@/components/comparison/PeriodComparisonWidget";
import { usePeriodComparison } from "@/hooks/usePeriodComparison";
import { type ComparisonGranularity } from "@/lib/comparison";
import { RouteErrorBoundary } from "@/components/RouteErrorBoundary";
import { DateRangePicker, type DateRange } from "@/components/DateRangePicker";
import {
  AnalyticsStatsSkeleton,
  ChartSkeleton,
} from "@/components/skeletons";
import { parseAnalyticsRange, serializeAnalyticsRange } from "@/lib/analyticsDateRange";
import {
  useSavedAnalyticsViewStore,
  snapshotToDateRange,
  type AnalyticsViewSnapshot,
} from "@/store/useSavedAnalyticsViewStore";

// Reserve fixed-height placeholders so lazy chart chunks never cause layout shift.
const CHART_PLACEHOLDER_CLASS = "animate-pulse h-48 bg-white/10 rounded";
const DASHBOARD_PLACEHOLDER_CLASS = "animate-pulse h-64 bg-white/10 rounded";

const PortfolioAllocationChart = dynamic(
  () =>
    import("@/components/chart/PortfolioAllocationChart").then((mod) => ({
      default: mod.PortfolioAllocationChart,
    })),
  {
    loading: () => <div className={CHART_PLACEHOLDER_CLASS} />,
    ssr: false,
  }
);

const PnLWidget = dynamic(
  () =>
    import("@/components/chart/PnLWidget").then((mod) => ({
      default: mod.PnLWidget,
    })),
  {
    loading: () => <div className={CHART_PLACEHOLDER_CLASS} />,
    ssr: false,
  }
);

const PerformanceDashboard = dynamic(
  () =>
    import("@/components/performance/PerformanceDashboard").then(
      (m) => m.PerformanceDashboard
    ),
  {
    loading: () => <div className={DASHBOARD_PLACEHOLDER_CLASS} />,
    ssr: false,
  }
);

// Freshness threshold (ms) after which data is considered stale (#773)
const STALE_THRESHOLD_MS = 5 * 60 * 1000;

type RefreshStatus = "idle" | "pending" | "success" | "error";

// ---------------------------------------------------------------------------
// Historical balance snapshots (#1265)
// ---------------------------------------------------------------------------

/** A single point-in-time portfolio valuation used for historical inspection. */
export interface HistoricalBalanceSnapshot {
  /** ISO date (YYYY-MM-DD) the snapshot was recorded for. */
  date: string;
  /** Total portfolio value at that date, in `currency`. */
  value: number;
  /** ISO 4217 currency code the value is denominated in. */
  currency: string;
}

/**
 * Find the snapshot matching a selected date (YYYY-MM-DD).
 * Returns `null` when no history exists for that date — callers must NOT
 * substitute today's value in that case.
 */
export function findSnapshotForDate(
  snapshots: HistoricalBalanceSnapshot[],
  date: string
): HistoricalBalanceSnapshot | null {
  return snapshots.find((snapshot) => snapshot.date === date) ?? null;
}

function formatSnapshotDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatSnapshotValue(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${value.toLocaleString()} ${currency}`;
  }
}

/**
 * Historical balance snapshot panel (#1265).
 *
 * Lets users pick a prior date and inspect the portfolio value recorded for
 * that date. When no history exists for the selected date, it explains the
 * gap explicitly and never falls back to today's value.
 */
function HistoricalBalanceSnapshotPanel({
  snapshots,
}: {
  snapshots: HistoricalBalanceSnapshot[];
}) {
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const today = new Date();
    return today.toISOString().slice(0, 10);
  });

  const snapshot = useMemo(
    () => findSnapshotForDate(snapshots, selectedDate),
    [snapshots, selectedDate]
  );

  return (
    <section
      className="rounded-xl border border-white/10 bg-white/5 p-4"
      aria-labelledby="historical-balance-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="historical-balance-heading"
          className="text-sm font-semibold text-foreground"
        >
          Historical balance
        </h2>
        <label className="flex items-center gap-2 text-xs text-foreground-muted">
          <span>Date</span>
          <input
            type="date"
            value={selectedDate}
            max={new Date().toISOString().slice(0, 10)}
            onChange={(event) => setSelectedDate(event.target.value)}
            className="rounded-md border border-white/10 bg-transparent px-2 py-1 text-xs text-foreground"
            aria-label="Select a date to inspect historical portfolio balance"
          />
        </label>
      </div>

      <div className="mt-3" role="status" aria-live="polite">
        {snapshot ? (
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-2xl font-semibold text-foreground">
              {formatSnapshotValue(snapshot.value, snapshot.currency)}
            </span>
            <span className="text-xs text-foreground-muted">
              {formatSnapshotDate(snapshot.date)} · {snapshot.currency}
            </span>
          </div>
        ) : (
          <p className="text-xs text-foreground-muted">
            No historical balance is available for {formatSnapshotDate(selectedDate)}.
            Today&apos;s value is not shown in its place.
          </p>
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Per-wallet allocation breakdown (#866)
// ---------------------------------------------------------------------------

/** A single connected wallet and its contribution to the portfolio. */
export interface ConnectedWalletAllocation {
  /** Stable wallet address used as a unique identity. */
  address: string;
  /** Optional human-friendly label (e.g. ENS name). */
  label?: string;
  /** Allocation value contributed by this wallet. */
  value: number;
  /** Whether the wallet is currently connected/available. */
  available: boolean;
}

/** Allocation view mode: aggregate across wallets, or per-wallet breakdown. */
type AllocationViewMode = "aggregate" | "per-wallet";

/**
 * Filter out unavailable wallets so they never corrupt aggregate totals.
 * Returns only wallets that are connected and available.
 */
export function getAvailableWallets(
  wallets: ConnectedWalletAllocation[]
): ConnectedWalletAllocation[] {
  return wallets.filter((wallet) => wallet.available);
}

/**
 * Sum the allocation values of available wallets only.
 * Unavailable wallets are excluded so totals stay accurate.
 */
export function sumAvailableAllocation(
  wallets: ConnectedWalletAllocation[]
): number {
  return getAvailableWallets(wallets).reduce((sum, wallet) => sum + wallet.value, 0);
}

/** Short, distinguishable display identity for a wallet. */
export function formatWalletIdentity(wallet: ConnectedWalletAllocation): string {
  if (wallet.label) return wallet.label;
  const { address } = wallet;
  if (address.length <= 10) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

// ---------------------------------------------------------------------------
// Data freshness (#772)
// ---------------------------------------------------------------------------

/** How long before a metric's data is considered stale. */
const STALE_AFTER_MS = 5 * 60 * 1000;

/**
 * Freshness states for a metric card:
 * - "loading": data has not arrived yet
 * - "fresh": data arrived recently
 * - "stale": data arrived but is older than STALE_AFTER_MS
 * - "unavailable": no timestamp could be determined
 */
type FreshnessState = "loading" | "fresh" | "stale" | "unavailable";

function formatRelativeTime(from: Date, now: Date): string {
  const diffMs = Math.max(0, now.getTime() - from.getTime());
  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 45) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function formatExactTime(date: Date): string {
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/**
 * Human-readable freshness timestamp for a metric card.
 *
 * - Exposes the exact time via `title` and `aria-label` for assistive tech.
 * - Distinguishes loading / fresh / stale / unavailable states.
 * - Reserves a fixed-height line so timestamp updates never shift layout.
 */
function MetricFreshness({
  updatedAt,
  isLoading,
  label,
}: {
  updatedAt: Date | null;
  isLoading: boolean;
  label: string;
}) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const state: FreshnessState = isLoading
    ? "loading"
    : updatedAt === null
      ? "unavailable"
      : now.getTime() - updatedAt.getTime() > STALE_AFTER_MS
        ? "stale"
        : "fresh";

  const relative =
    state === "loading"
      ? "Updating…"
      : state === "unavailable"
        ? "Unavailable"
        : updatedAt
          ? formatRelativeTime(updatedAt, now)
          : "Unavailable";

  const exact = updatedAt ? formatExactTime(updatedAt) : null;

  const accessibleLabel =
    state === "loading"
      ? `${label} data is loading`
      : state === "unavailable"
        ? `${label} data freshness is unavailable`
        : `${label} data last updated ${exact}${state === "stale" ? " (stale)" : ""}`;

  const dotClass =
    state === "loading"
      ? "bg-sky-400 animate-pulse"
      : state === "stale"
        ? "bg-amber-400"
        : state === "unavailable"
          ? "bg-slate-500"
          : "bg-emerald-400";

  const textClass =
    state === "stale"
      ? "text-amber-400"
      : state === "unavailable"
        ? "text-foreground-muted"
        : "text-foreground-muted";

  return (
    <p
      className={`mt-1 flex h-4 items-center gap-1.5 text-xs ${textClass}`}
      title={exact ? `Last updated ${exact}` : undefined}
      aria-label={accessibleLabel}
      role="status"
      aria-live="polite"
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} aria-hidden="true" />
      <span className="truncate">
        {state === "stale" ? `Stale · ${relative}` : relative}
      </span>
    </p>
  );
}

// ---------------------------------------------------------------------------
// Inner page — has access to hooks
// ---------------------------------------------------------------------------
function AnalyticsPageInner() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // Period-over-period comparison state (#405)
  const [granularity, setGranularity] = useState<ComparisonGranularity>("month");
  const [customRange, setCustomRange] = useState<DateRange>(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 30);
    return { start, end };
  });

  useEffect(() => {
    const range = parseAnalyticsRange(searchParams.toString());
    if (range) setCustomRange(range);
  }, [searchParams]);

  const updateCustomRange = (range: DateRange) => {
    setCustomRange(range);
    router.replace(`${pathname}${serializeAnalyticsRange(range)}`);
  };

  // Get period comparison data from portfolio
  const {
    pnl,
    winRate,
    totalTrades,
    priorPnl,
    priorWinRate,
    priorTotalTrades,
    isDemo,
  } = usePeriodComparison();

  // Per-wallet allocation breakdown state (#866)
  const [allocationView, setAllocationView] = useState<AllocationViewMode>("aggregate");
  const [connectedWallets, setConnectedWallets] = useState<ConnectedWalletAllocation[]>([]);

  // Stale-data tracking + refresh state (#773)
  const [lastUpdated, setLastUpdated] = useState<number>(() => Date.now());
  const [isStale, setIsStale] = useState(false);
  const [refreshStatus, setRefreshStatus] = useState<RefreshStatus>("idle");
  const statusResetRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Initial data fetch / wallet connection loading state (#1196)
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  useEffect(() => {
    // Show skeletons until the first data fetch settles.
    const id = window.setTimeout(() => setIsInitialLoading(false), 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    const range = parseAnalyticsRange(searchParams.toString());
    if (range) setCustomRange(range);
  }, [searchParams]);

  // Mark data stale once it ages past the freshness threshold.
  useEffect(() => {
    const check = () => setIsStale(Date.now() - lastUpdated > STALE_THRESHOLD_MS);
    check();
    const interval = setInterval(check, 30 * 1000);
    return () => clearInterval(interval);
  }, [lastUpdated]);

  useEffect(() => {
    return () => {
      if (statusResetRef.current) clearTimeout(statusResetRef.current);
    };
  }, []);

  const updateCustomRange = (range: DateRange) => {
    setCustomRange(range);
    router.replace(`${pathname}${serializeAnalyticsRange(range)}`, { scroll: false });
  };

  // ── Saved view tabs (#791) ──────────────────────────────────────────────
  const { activeViewId } = useSavedAnalyticsViewStore();

  /** Build the snapshot of the current live view state for saving. */
  const currentSnapshot = useMemo<AnalyticsViewSnapshot>(() => ({
    rangeStart: customRange.start.toISOString(),
    rangeEnd: customRange.end.toISOString(),
    granularity,
  }), [customRange, granularity]);

  /** Apply a saved view: hydrate local state from the snapshot. */
  const handleApplyView = useCallback((snapshot: AnalyticsViewSnapshot) => {
    const range = snapshotToDateRange(snapshot);
    setCustomRange(range);
    setGranularity(snapshot.granularity);
    router.replace(`${pathname}${serializeAnalyticsRange(range)}`, { scroll: false });
  }, [pathname, router]);

  // Available wallets only — unavailable wallets must not corrupt totals (#866)
  const availableWallets = useMemo(
    () => getAvailableWallets(connectedWallets),
    [connectedWallets]
  );

  const aggregateTotal = useMemo(
    () => sumAvailableAllocation(connectedWallets),
    [connectedWallets]
  );

  // Historical balance snapshots (#1265) — populated from available history.
  const [historicalSnapshots] = useState<HistoricalBalanceSnapshot[]>([]);

  return (
    <RouteErrorBoundary>
      <div className="space-y-6">
        <RouteBreadcrumb />
  // Historical balance snapshots (#1265) — populated from available history.
  const [historicalSnapshots] = useState<HistoricalBalanceSnapshot[]>([]);
        <DateRangePicker value={customRange} onChange={updateCustomRange} />
        <SavedViewTabs />
        <PeriodComparisonWidget granularity={granularity} onGranularityChange={setGranularity} />
        <PortfolioAllocationChart />
        <PnLWidget />
        <PerformanceDashboard />
        <PnLShareCardGenerator />
      </div>

      <SavedViewTabs
        currentSnapshot={currentSnapshot}
        onApplyView={handleApplyView}
        activeViewId={activeViewId}
      />

      {/* Portfolio allocation — aggregate vs per-wallet breakdown (#866) */}
      <section aria-labelledby="portfolio-allocation-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="portfolio-allocation-heading" className="text-lg font-medium">
            Portfolio allocation
          </h2>
          <div
            role="group"
            aria-label="Portfolio allocation view"
            className="inline-flex rounded-md border border-white/10 p-0.5 text-sm"
          >
            <button
              type="button"
              aria-pressed={allocationView === "aggregate"}
              onClick={() => setAllocationView("aggregate")}
              className={`rounded px-3 py-1 transition-colors ${
                allocationView === "aggregate"
                  ? "bg-white/15 text-foreground"
                  : "text-foreground-muted hover:text-foreground"
              }`}
            >
              Aggregate
            </button>
            <button
              type="button"
              aria-pressed={allocationView === "per-wallet"}
              onClick={() => setAllocationView("per-wallet")}
              className={`rounded px-3 py-1 transition-colors ${
                allocationView === "per-wallet"
                  ? "bg-white/15 text-foreground"
                  : "text-foreground-muted hover:text-foreground"
              }`}
            >
              Per wallet
            </button>
          </div>
        </div>

        {isInitialLoading ? (
          <ChartSkeleton className="h-64" />
        ) : allocationView === "aggregate" ? (
          <PortfolioAllocationChart />
        ) : availableWallets.length === 0 ? (
          <p className="text-sm text-foreground-muted">
            No connected wallets available to break down.
          </p>
        ) : (
          <ul className="space-y-2" aria-label="Allocation by connected wallet">
            {availableWallets.map((wallet) => {
              const share =
                aggregateTotal > 0 ? (wallet.value / aggregateTotal) * 100 : 0;
              return (
                <li
                  key={wallet.address}
                  className="flex items-center justify-between gap-3 rounded-md border border-white/10 px-3 py-2 text-sm"
                >
                  <span className="font-mono truncate" title={wallet.address}>
                    {formatWalletIdentity(wallet)}
                  </span>
                  <span className="flex items-center gap-3 tabular-nums">
                    <span className="text-foreground-muted">
                      {wallet.value.toLocaleString()}
                    </span>
                    <span className="w-14 text-right">{share.toFixed(1)}%</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Custom analytics date range */}
      <div className="mb-6">
        <h2 className="mb-2 text-sm font-semibold text-foreground-muted">
          Custom range
        </h2>
        <DateRangePicker value={customRange} onChange={updateCustomRange} />
      </div>

      {/* Period-over-period comparison statistics below the chart */}
      {isInitialLoading ? (
        <AnalyticsStatsSkeleton />
      ) : (
        <PeriodComparisonWidget
          pnl={pnl}
          winRate={winRate}
          totalTrades={totalTrades}
          priorPnl={priorPnl}
          priorWinRate={priorWinRate}
          priorTotalTrades={priorTotalTrades}
          granularity={granularity}
          onGranularityChange={setGranularity}
          isDemo={isDemo}
        />
      )}

      <PnLWidget />

      {isInitialLoading ? <AnalyticsStatsSkeleton /> : <PerformanceDashboard />}
    </div>
    </RouteErrorBoundary>
  );
}

export default function AnalyticsPage() {
  return <AnalyticsPageInner />;
}
