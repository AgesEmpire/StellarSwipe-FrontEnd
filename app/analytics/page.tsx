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
// Pool analytics dashboard (#1191)
// ---------------------------------------------------------------------------

type PoolPriceRange = "1D" | "7D" | "30D";

interface PoolAnalytics {
  id: string;
  name: string;
  tvl: number;
  volume24h: number;
  fees7d: number;
  priceHistory: Record<PoolPriceRange, number[]>;
}

const POOL_PRICE_RANGES: PoolPriceRange[] = ["1D", "7D", "30D"];

function formatUsd(value: number): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `$${value.toLocaleString()}`;
  }
}

/**
 * Pool analytics dashboard (#1191).
 *
 * Shows TVL, 24h volume and 7d fees for a selected liquidity pool along with
 * a price history line chart and a 1D/7D/30D range selector.
 */
function PoolAnalyticsDashboard() {
  const [pools, setPools] = useState<PoolAnalytics[]>([]);
  const [selectedPoolId, setSelectedPoolId] = useState<string>("");
  const [range, setRange] = useState<PoolPriceRange>("7D");
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadPools() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch("/api/analytics/pools");
        if (!response.ok) {
          throw new Error(`Failed to load pool analytics (${response.status})`);
        }
        const data = (await response.json()) as PoolAnalytics[];
        if (cancelled) return;
        setPools(data);
        setSelectedPoolId((current) => current || data[0]?.id || "");
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load pool analytics");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPools();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedPool = useMemo(
    () => pools.find((pool) => pool.id === selectedPoolId) ?? null,
    [pools, selectedPoolId]
  );

  const priceSeries = selectedPool?.priceHistory[range] ?? [];

  const chartPoints = useMemo(() => {
    if (priceSeries.length === 0) return "";
    const max = Math.max(...priceSeries);
    const min = Math.min(...priceSeries);
    const span = max - min || 1;
    return priceSeries
      .map((price, index) => {
        const x = priceSeries.length === 1 ? 0 : (index / (priceSeries.length - 1)) * 100;
        const y = 100 - ((price - min) / span) * 100;
        return `${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(" ");
  }, [priceSeries]);

  return (
    <section
      className="space-y-4"
      aria-labelledby="pool-analytics-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="pool-analytics-heading"
          className="text-sm font-semibold text-foreground"
        >
          Pool analytics
        </h2>
        <label className="flex items-center gap-2 text-xs text-foreground-muted">
          <span>Pool</span>
          <select
            value={selectedPoolId}
            onChange={(event) => setSelectedPoolId(event.target.value)}
            disabled={loading || pools.length === 0}
            className="rounded-md border border-white/10 bg-transparent px-2 py-1 text-xs text-foreground"
            aria-label="Select a liquidity pool"
          >
            {pools.length === 0 ? (
              <option value="">No pools available</option>
            ) : (
              pools.map((pool) => (
                <option key={pool.id} value={pool.id}>
                  {pool.name}
                </option>
              ))
            )}
          </select>
        </label>
      </div>

      {loading ? (
        <div className="space-y-4">
          <AnalyticsStatsSkeleton />
          <ChartSkeleton />
        </div>
      ) : error ? (
        <p className="text-xs text-red-400" role="alert">
          {error}
        </p>
      ) : !selectedPool ? (
        <p className="text-xs text-foreground-muted">
          No pool analytics data is available.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs text-foreground-muted">TVL</p>
              <p className="mt-1 text-2xl font-semibold text-foreground">
                {formatUsd(selectedPool.tvl)}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs text-foreground-muted">24h volume</p>
              <p className="mt-1 text-2xl font-semibold text-foreground">
                {formatUsd(selectedPool.volume24h)}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs text-foreground-muted">7d fees earned</p>
              <p className="mt-1 text-2xl font-semibold text-foreground">
                {formatUsd(selectedPool.fees7d)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-foreground">
                Price history
              </h3>
              <div className="flex items-center gap-1" role="group" aria-label="Price history range">
                {POOL_PRICE_RANGES.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setRange(option)}
                    aria-pressed={range === option}
                    className={`rounded-md px-2 py-1 text-xs ${
                      range === option
                        ? "bg-white/15 text-foreground"
                        : "text-foreground-muted hover:text-foreground"
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            {priceSeries.length === 0 ? (
              <p className="mt-3 text-xs text-foreground-muted">
                No price history available for this range.
              </p>
            ) : (
              <svg
                className="mt-3 h-48 w-full"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                role="img"
                aria-label={`${selectedPool.name} price history for ${range}`}
              >
                <polyline
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  vectorEffect="non-scaling-stroke"
                  points={chartPoints}
                />
              </svg>
            )}
          </div>
        </>
      )}
    </section>
  );
}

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

/** Ho