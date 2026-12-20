/**
 * Token Pair Comparison Tool (#1206)
 *
 * Pure data/formatting helpers for comparing two or more Stellar token pairs
 * side by side — rate, 24h change, volume and spread — so the component can
 * stay presentational and these helpers can be unit tested independently.
 */

export interface TokenPairStats {
  pair: string;
  /** Current exchange rate: 1 base unit = rate quote units. */
  rate: number;
  /** 24h percentage change in rate, e.g. 1.25 for +1.25%. */
  change24hPct: number;
  /** 24h trading volume in quote currency. */
  volume24h: number;
  /** Bid/ask spread in percent. */
  spreadPct: number;
}

export interface TokenPairComparisonRow extends TokenPairStats {
  /** True when this pair has the best (lowest) spread among the compared set. */
  isBestSpread: boolean;
  /** True when this pair has the highest 24h volume among the compared set. */
  isHighestVolume: boolean;
}

/** Builds comparison rows and flags the best spread / highest volume pair. */
export function buildTokenPairComparisonRows(
  pairs: readonly TokenPairStats[]
): TokenPairComparisonRow[] {
  if (pairs.length === 0) return [];
  const minSpread = Math.min(...pairs.map((p) => p.spreadPct));
  const maxVolume = Math.max(...pairs.map((p) => p.volume24h));
  return pairs.map((p) => ({
    ...p,
    isBestSpread: p.spreadPct === minSpread,
    isHighestVolume: p.volume24h === maxVolume,
  }));
}

export function formatRate(rate: number): string {
  return rate.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  });
}

export function formatChangePct(pct: number): string {
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(2)}%`;
}

export function formatVolume(volume: number): string {
  if (volume >= 1_000_000) return `$${(volume / 1_000_000).toFixed(2)}M`;
  if (volume >= 1_000) return `$${(volume / 1_000).toFixed(1)}K`;
  return `$${volume.toFixed(0)}`;
}
