/**
 * Copy-trade size comparison helpers (#1278).
 *
 * Given one base quote (price, fees) and a set of amount presets (% of
 * portfolio balance), derives per-preset rows showing:
 *   - the trade amount in the from-asset
 *   - the estimated received amount in the to-asset
 *   - the platform fee (0.1 %)
 *   - the minimum received after slippage
 *
 * All functions are pure with no side-effects so they are testable in
 * isolation and safe to call during render.
 */

/** Platform fee rate applied to every trade. */
export const PLATFORM_FEE_RATE = 0.001; // 0.1 %

/**
 * A single preset row as shown in the comparison table.
 */
export interface PresetComparisonRow {
  /** Percentage of portfolio balance this preset represents (e.g. 25). */
  preset: number;
  /** Trade amount in the from-asset, derived from balance × (preset / 100). */
  fromAmount: number;
  /** Estimated received amount in the to-asset, derived from the base quote rate. */
  toAmount: number;
  /** Platform fee charged on this trade size (0.1 % of fromAmount). */
  platformFee: number;
  /**
   * Minimum received after slippage tolerance.
   * null when toAmount is zero or the input is invalid.
   */
  minReceived: number | null;
}

export interface BuildComparisonRowsOptions {
  /** User's portfolio balance in the from-asset. */
  balanceFrom: number;
  /** Preset percentages to compare (e.g. [25, 50, 75, 100]). */
  presets: readonly number[];
  /**
   * Base exchange rate from the current quote: how many to-asset units
   * one from-asset unit is worth (e.g. 0.094 for XLM→USDC).
   */
  quoteRate: number;
  /**
   * Slippage tolerance in percent (e.g. 0.5 = 0.5 %).
   * Used to compute minReceived.
   */
  slippagePct: number;
}

/**
 * Builds the per-preset comparison rows from one shared quote.
 *
 * Returns an empty array when `balanceFrom` ≤ 0, `quoteRate` ≤ 0, or
 * `presets` is empty, so the caller can render an appropriate empty state
 * rather than meaningless zero rows.
 */
export function buildComparisonRows(
  options: BuildComparisonRowsOptions
): PresetComparisonRow[] {
  const { balanceFrom, presets, quoteRate, slippagePct } = options;

  if (
    !Number.isFinite(balanceFrom) ||
    balanceFrom <= 0 ||
    !Number.isFinite(quoteRate) ||
    quoteRate <= 0 ||
    presets.length === 0
  ) {
    return [];
  }

  const slippageFactor = 1 - Math.max(0, slippagePct) / 100;

  return presets.map((preset) => {
    const fromAmount = balanceFrom * (preset / 100);
    const toAmount = fromAmount * quoteRate;
    const platformFee = fromAmount * PLATFORM_FEE_RATE;
    const minReceived = toAmount > 0 ? toAmount * slippageFactor : null;

    return {
      preset,
      fromAmount,
      toAmount,
      platformFee,
      minReceived,
    };
  });
}

/**
 * Returns whether a quote timestamp is stale (older than `thresholdMs`).
 * Treats a missing or unparseable timestamp as stale.
 */
export function isQuoteStale(
  quotedAt: Date | string | number | null | undefined,
  thresholdMs = 30_000
): boolean {
  if (quotedAt === null || quotedAt === undefined) return true;
  const ts =
    quotedAt instanceof Date ? quotedAt.getTime() : new Date(quotedAt).getTime();
  if (!Number.isFinite(ts)) return true;
  return Date.now() - ts >= thresholdMs;
}

/**
 * Formats a number to a fixed number of decimal places, trimming trailing
 * zeros for clean display (e.g. "9.5" instead of "9.5000000").
 */
export function formatAmount(value: number, maxDecimals = 7): string {
  if (!Number.isFinite(value)) return "—";
  return parseFloat(value.toFixed(maxDecimals)).toString();
}
