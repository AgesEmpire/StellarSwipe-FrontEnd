"use client";

import { useMemo } from "react";
import { AlertTriangle, RefreshCw, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  buildComparisonRows,
  isQuoteStale,
  formatAmount,
  type PresetComparisonRow,
} from "@/lib/trade/copyTradeSizeComparison";
import { formatSlippage } from "@/lib/trade/slippagePresets";

// ── Types ────────────────────────────────────────────────────────────────────

export interface CopyTradeSizeComparisonProps {
  /** User's available balance in the from-asset. */
  balanceFrom: number;
  /** Symbol of the asset being sold (e.g. "XLM"). */
  fromSymbol: string;
  /** Symbol of the asset being bought (e.g. "USDC"). */
  toSymbol: string;
  /**
   * Base exchange rate from the current quote: how many to-asset units one
   * from-asset unit is worth. Derived from a single live quote shared across
   * all presets — not re-fetched per row.
   */
  quoteRate: number;
  /**
   * When the quote was fetched. Used to show a stale/expired warning.
   * Treats null / undefined as stale.
   */
  quotedAt?: Date | string | number | null;
  /**
   * Preset percentages to compare (e.g. [25, 50, 75, 100]).
   * Sourced from the user's saved trade-size presets.
   */
  presets: readonly number[];
  /**
   * Active slippage tolerance in percent (e.g. 0.5).
   * Used to compute the min. received column.
   */
  slippagePct: number;
  /** The currently selected preset percentage, if any. Highlights that row. */
  selectedPreset?: number | null;
  /** Called when the user clicks a preset row to select it. */
  onSelectPreset?: (preset: number) => void;
  /** Called when the user asks to refresh the quote. */
  onRefresh?: () => void;
  /** True while a quote refresh is in-flight. */
  isRefreshing?: boolean;
  /** True when the quote has expired and can no longer be used. */
  isExpired?: boolean;
  className?: string;
}

// ── Component ────────────────────────────────────────────────────────────────

/**
 * Compares user-selected trade sizes by estimated received amount and fees
 * before the user picks a copy size.
 *
 * All rows share one quote — there is no per-row network request.
 * Stale and expired quote states are surfaced clearly so users never act on
 * outdated data.
 */
export function CopyTradeSizeComparison({
  balanceFrom,
  fromSymbol,
  toSymbol,
  quoteRate,
  quotedAt,
  presets,
  slippagePct,
  selectedPreset = null,
  onSelectPreset,
  onRefresh,
  isRefreshing = false,
  isExpired = false,
  className,
}: CopyTradeSizeComparisonProps) {
  const rows = useMemo(
    () =>
      buildComparisonRows({
        balanceFrom,
        presets,
        quoteRate,
        slippagePct,
      }),
    [balanceFrom, presets, quoteRate, slippagePct]
  );

  const stale = isExpired || isQuoteStale(quotedAt);

  if (rows.length === 0) {
    return (
      <div
        role="status"
        className={cn(
          "rounded-xl border border-border bg-muted/20 px-4 py-6 text-center text-sm text-muted-foreground",
          className
        )}
      >
        No comparison available. Enter a valid balance and quote to compare
        sizes.
      </div>
    );
  }

  return (
    <section
      aria-labelledby="copy-trade-comparison-heading"
      className={cn("space-y-3", className)}
    >
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-3">
        <h2
          id="copy-trade-comparison-heading"
          className="text-xs font-semibold uppercase tracking-widest text-muted-foreground"
        >
          Size comparison
        </h2>
        <QuoteStatusBadge
          stale={stale}
          isExpired={isExpired}
          isRefreshing={isRefreshing}
          quotedAt={quotedAt}
          onRefresh={onRefresh}
        />
      </div>

      {/* ── Stale / expired banner ──────────────────────────────────────────── */}
      {stale && (
        <div
          role="alert"
          className={cn(
            "flex items-start gap-2 rounded-lg border px-3 py-2 text-xs",
            isExpired
              ? "border-destructive/40 bg-destructive/10 text-destructive"
              : "border-amber-500/30 bg-amber-500/10 text-amber-400"
          )}
        >
          <AlertTriangle
            size={13}
            className="mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <span>
            {isExpired
              ? "This quote has expired. Refresh before choosing a size."
              : "Quote values may be outdated. Refresh for the latest rates."}
            {onRefresh && (
              <>
                {" "}
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={isRefreshing}
                  className="underline underline-offset-2 hover:no-underline disabled:opacity-50"
                >
                  Refresh now
                </button>
              </>
            )}
          </span>
        </div>
      )}

      {/* ── Comparison table ────────────────────────────────────────────────── */}
      {/*
        Responsive layout:
        - Mobile (< sm): stacked card list — each preset is a full-width card
          so columns never squish below readable width on a 320 px screen.
        - sm+: horizontal scrollable table — standard row/column layout.
      */}

      {/* Mobile card list */}
      <ul
        className="flex flex-col gap-2 sm:hidden"
        aria-label={`Copy trade size comparison for ${fromSymbol} to ${toSymbol}`}
      >
        {rows.map((row) => (
          <PresetCard
            key={row.preset}
            row={row}
            fromSymbol={fromSymbol}
            toSymbol={toSymbol}
            slippagePct={slippagePct}
            isSelected={selectedPreset === row.preset}
            isStale={stale}
            onSelect={onSelectPreset}
          />
        ))}
      </ul>

      {/* Desktop table */}
      <div
        className="hidden sm:block overflow-x-auto rounded-xl border border-border"
        role="region"
        aria-label={`Copy trade size comparison for ${fromSymbol} to ${toSymbol}`}
      >
        <table className="w-full min-w-[480px] text-sm border-collapse">
          <thead>
            <tr className="border-b border-border bg-muted/30">
              <Th scope="col">Preset</Th>
              <Th scope="col" align="right">
                You pay ({fromSymbol})
              </Th>
              <Th scope="col" align="right">
                Est. received ({toSymbol})
              </Th>
              <Th scope="col" align="right">
                Platform fee ({fromSymbol})
              </Th>
              <Th scope="col" align="right">
                Min. received
                <span className="ml-1 font-normal text-muted-foreground/70">
                  ({formatSlippage(slippagePct)} slip.)
                </span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <PresetRow
                key={row.preset}
                row={row}
                fromSymbol={fromSymbol}
                toSymbol={toSymbol}
                isSelected={selectedPreset === row.preset}
                isStale={stale}
                isLast={i === rows.length - 1}
                onSelect={onSelectPreset}
              />
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Footer note ─────────────────────────────────────────────────────── */}
      <p className="text-[11px] text-muted-foreground leading-relaxed">
        All rows use the same quote (1&thinsp;{fromSymbol}&thinsp;=&thinsp;
        {formatAmount(quoteRate, 6)}&thinsp;{toSymbol}). Values are estimates
        only — actual execution may differ.
      </p>
    </section>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function QuoteStatusBadge({
  stale,
  isExpired,
  isRefreshing,
  quotedAt,
  onRefresh,
}: {
  stale: boolean;
  isExpired: boolean;
  isRefreshing: boolean;
  quotedAt?: Date | string | number | null;
  onRefresh?: () => void;
}) {
  if (isRefreshing) {
    return (
      <span
        role="status"
        aria-label="Refreshing quote"
        className="flex items-center gap-1 text-[11px] text-muted-foreground"
      >
        <RefreshCw size={11} className="animate-spin" aria-hidden="true" />
        Refreshing…
      </span>
    );
  }

  if (isExpired) {
    return (
      <button
        type="button"
        onClick={onRefresh}
        disabled={!onRefresh}
        aria-label="Quote expired — refresh"
        className="flex items-center gap-1 text-[11px] text-destructive hover:underline disabled:cursor-default"
      >
        <AlertTriangle size={11} aria-hidden="true" />
        Expired
      </button>
    );
  }

  if (stale) {
    return (
      <button
        type="button"
        onClick={onRefresh}
        disabled={!onRefresh}
        aria-label="Quote may be stale — refresh"
        className="flex items-center gap-1 text-[11px] text-amber-400 hover:underline disabled:cursor-default"
      >
        <AlertTriangle size={11} aria-hidden="true" />
        Stale
      </button>
    );
  }

  return (
    <span
      aria-label="Quote is current"
      className="flex items-center gap-1 text-[11px] text-green-500"
    >
      <CheckCircle2 size={11} aria-hidden="true" />
      Live
    </span>
  );
}

function PresetCard({
  row,
  fromSymbol,
  toSymbol,
  slippagePct,
  isSelected,
  isStale,
  onSelect,
}: {
  row: PresetComparisonRow;
  fromSymbol: string;
  toSymbol: string;
  slippagePct: number;
  isSelected: boolean;
  isStale: boolean;
  onSelect?: (preset: number) => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect?.(row.preset)}
        aria-pressed={isSelected}
        aria-label={`Select ${row.preset}% preset: pay ${formatAmount(row.fromAmount, 4)} ${fromSymbol}, receive approximately ${formatAmount(row.toAmount, 4)} ${toSymbol}`}
        className={cn(
          "w-full rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isSelected
            ? "border-primary/60 bg-primary/10"
            : "border-border bg-muted/20 hover:bg-muted/40",
          isStale && "opacity-80"
        )}
      >
        {/* Preset label row */}
        <div className="flex items-center justify-between mb-2">
          <span className="font-semibold text-foreground">{row.preset}%</span>
          <span className="text-xs text-muted-foreground">
            {formatAmount(row.fromAmount, 4)}&thinsp;{fromSymbol}
          </span>
        </div>

        {/* Detail rows */}
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
          <dt className="text-muted-foreground">Est. received</dt>
          <dd className="text-right font-mono text-foreground">
            {formatAmount(row.toAmount, 4)}&thinsp;{toSymbol}
          </dd>

          <dt className="text-muted-foreground">Platform fee</dt>
          <dd className="text-right font-mono text-foreground">
            {formatAmount(row.platformFee, 6)}&thinsp;{fromSymbol}
          </dd>

          <dt className="text-muted-foreground">
            Min. received
            <span className="ml-1 text-muted-foreground/60">
              ({formatSlippage(slippagePct)})
            </span>
          </dt>
          <dd className="text-right font-mono text-foreground">
            {row.minReceived !== null
              ? `${formatAmount(row.minReceived, 4)}\u202f${toSymbol}`
              : "—"}
          </dd>
        </dl>
      </button>
    </li>
  );
}

function PresetRow({
  row,
  fromSymbol,
  toSymbol,
  isSelected,
  isStale,
  isLast,
  onSelect,
}: {
  row: PresetComparisonRow;
  fromSymbol: string;
  toSymbol: string;
  isSelected: boolean;
  isStale: boolean;
  isLast: boolean;
  onSelect?: (preset: number) => void;
}) {
  return (
    <tr
      className={cn(
        "cursor-pointer transition-colors focus-within:bg-muted/30 hover:bg-muted/30",
        isSelected && "bg-primary/10",
        !isLast && "border-b border-border",
        isStale && "opacity-80"
      )}
      aria-selected={isSelected}
      onClick={() => onSelect?.(row.preset)}
    >
      <Td>
        <button
          type="button"
          aria-pressed={isSelected}
          aria-label={`${row.preset}% preset`}
          className="font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
          onClick={(e) => {
            e.stopPropagation();
            onSelect?.(row.preset);
          }}
        >
          {row.preset}%
        </button>
      </Td>
      <Td align="right" mono>
        {formatAmount(row.fromAmount, 4)}
      </Td>
      <Td align="right" mono className="text-green-600 dark:text-green-400">
        {formatAmount(row.toAmount, 4)}
      </Td>
      <Td align="right" mono className="text-muted-foreground">
        {formatAmount(row.platformFee, 6)}
      </Td>
      <Td align="right" mono>
        {row.minReceived !== null ? formatAmount(row.minReceived, 4) : "—"}
      </Td>
    </tr>
  );
}

function Th({
  children,
  scope,
  align = "left",
}: {
  children: React.ReactNode;
  scope?: "col" | "row";
  align?: "left" | "right";
}) {
  return (
    <th
      scope={scope}
      className={cn(
        "px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground",
        align === "right" ? "text-right" : "text-left"
      )}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  align = "left",
  mono = false,
  className,
}: {
  children: React.ReactNode;
  align?: "left" | "right";
  mono?: boolean;
  className?: string;
}) {
  return (
    <td
      className={cn(
        "px-3 py-2.5 text-sm",
        align === "right" ? "text-right" : "text-left",
        mono && "font-mono tabular-nums",
        className
      )}
    >
      {children}
    </td>
  );
}
