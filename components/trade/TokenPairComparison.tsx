"use client";

import * as React from "react";
import { TrendingUp, TrendingDown, Award, Flame } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  buildTokenPairComparisonRows,
  formatRate,
  formatChangePct,
  formatVolume,
  type TokenPairStats,
} from "@/lib/trade/tokenPairComparison";

export interface TokenPairComparisonProps {
  /** Pairs to compare, e.g. XLM/USDC, XLM/AQUA. */
  pairs: readonly TokenPairStats[];
  /** Called when the user picks a pair to trade. */
  onSelectPair?: (pair: string) => void;
  selectedPair?: string | null;
  className?: string;
}

/**
 * Token Pair Comparison Tool (#1206).
 *
 * Lets a trader compare rate, 24h change, volume and spread across multiple
 * Stellar token pairs at a glance, highlighting the best spread and highest
 * volume pair so the best execution venue is obvious without manual math.
 */
export function TokenPairComparison({
  pairs,
  onSelectPair,
  selectedPair = null,
  className,
}: TokenPairComparisonProps) {
  const rows = React.useMemo(() => buildTokenPairComparisonRows(pairs), [pairs]);

  if (rows.length === 0) {
    return (
      <div
        role="status"
        className={cn(
          "rounded-xl border border-border bg-muted/20 px-4 py-6 text-center text-sm text-muted-foreground",
          className
        )}
      >
        No pairs available to compare.
      </div>
    );
  }

  return (
    <section
      aria-labelledby="token-pair-comparison-heading"
      className={cn("space-y-3", className)}
    >
      <h2
        id="token-pair-comparison-heading"
        className="text-xs font-semibold uppercase tracking-widest text-muted-foreground"
      >
        Compare token pairs
      </h2>

      <ul className="flex flex-col gap-2">
        {rows.map((row) => {
          const isUp = row.change24hPct >= 0;
          const ChangeIcon = isUp ? TrendingUp : TrendingDown;
          const isSelected = selectedPair === row.pair;
          return (
            <li key={row.pair}>
              <button
                type="button"
                onClick={() => onSelectPair?.(row.pair)}
                aria-pressed={isSelected}
                aria-label={`${row.pair}: rate ${formatRate(row.rate)}, ${formatChangePct(
                  row.change24hPct
                )} over 24 hours`}
                className={cn(
                  "w-full rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "border-primary/60 bg-primary/10"
                    : "border-border bg-muted/20 hover:bg-muted/40"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">{row.pair}</span>
                  <span className="font-mono text-sm tabular-nums text-foreground">
                    {formatRate(row.rate)}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span
                    className={cn(
                      "flex items-center gap-1 font-medium",
                      isUp
                        ? "text-green-600 dark:text-green-400"
                        : "text-red-600 dark:text-red-400"
                    )}
                  >
                    <ChangeIcon size={12} aria-hidden="true" />
                    {formatChangePct(row.change24hPct)}
                  </span>
                  <span>Vol: {formatVolume(row.volume24h)}</span>
                  <span>Spread: {row.spreadPct.toFixed(2)}%</span>
                  {row.isBestSpread && (
                    <span className="flex items-center gap-1 text-primary">
                      <Award size={12} aria-hidden="true" />
                      Best spread
                    </span>
                  )}
                  {row.isHighestVolume && (
                    <span className="flex items-center gap-1 text-amber-500">
                      <Flame size={12} aria-hidden="true" />
                      Most active
                    </span>
                  )}
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      <p className="text-[11px] text-muted-foreground leading-relaxed">
        Rates, volume and spread are estimates and may differ at execution.
      </p>
    </section>
  );
}
