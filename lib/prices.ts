export interface TokenPrice {
  symbol: string;
  usd: number;
  updatedAt: number;
}

export interface PriceFeedOptions {
  /** Base URL for the price feed API. Defaults to the public CoinGecko endpoint. */
  baseUrl?: string;
  /** Optional fetch implementation (useful for tests / SSR). */
  fetcher?: typeof fetch;
}

const DEFAULT_BASE_URL = 'https://api.coingecko.com/api/v3';

/**
 * Maps common token symbols to CoinGecko ids. Unknown symbols fall back to the
 * lowercased symbol, which works for many tokens on CoinGecko.
 */
const SYMBOL_TO_ID: Record<string, string> = {
  ETH: 'ethereum',
  WETH: 'weth',
  BTC: 'bitcoin',
  WBTC: 'wrapped-bitcoin',
  USDC: 'usd-coin',
  USDT: 'tether',
  DAI: 'dai',
  MATIC: 'matic-network',
  POL: 'polygon-ecosystem-token',
  ARB: 'arbitrum',
  OP: 'optimism',
  AVAX: 'avalanche-2',
  BNB: 'binancecoin',
  SOL: 'solana',
  LINK: 'chainlink',
  UNI: 'uniswap',
};

export function symbolToCoinGeckoId(symbol: string): string {
  const key = symbol.trim().toUpperCase();
  return SYMBOL_TO_ID[key] ?? symbol.trim().toLowerCase();
}

/**
 * Fetches USD prices for the given token symbols from the price feed.
 * Returns a map keyed by uppercased symbol. Symbols that fail to resolve are
 * omitted rather than throwing, so the UI can degrade gracefully.
 */
export async function fetchTokenPrices(
  symbols: string[],
  options: PriceFeedOptions = {},
): Promise<Record<string, number>> {
  const unique = Array.from(
    new Set(symbols.map((s) => s.trim().toUpperCase()).filter(Boolean)),
  );
  if (unique.length === 0) return {};

  const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
  const fetcher = options.fetcher ?? fetch;
  const ids = unique.map(symbolToCoinGeckoId).join(',');
  const url = `${baseUrl}/simple/price?ids=${encodeURIComponent(
    ids,
  )}&vs_currencies=usd`;

  try {
    const res = await fetcher(url, {
      headers: { accept: 'application/json' },
    });
    if (!res.ok) return {};
    const data = (await res.json()) as Record<string, { usd?: number }>;

    const prices: Record<string, number> = {};
    for (const symbol of unique) {
      const id = symbolToCoinGeckoId(symbol);
      const usd = data?.[id]?.usd;
      if (typeof usd === 'number' && Number.isFinite(usd)) {
        prices[symbol] = usd;
      }
    }
    return prices;
  } catch {
    return {};
  }
}

/**
 * Computes the USD equivalent of a token amount given its USD price.
 * Returns null when the price is unavailable or the amount is not finite.
 */
export function toUsdEquivalent(
  amount: number | string,
  usdPrice: number | undefined | null,
): number | null {
  const numeric = typeof amount === 'string' ? Number(amount) : amount;
  if (!Number.isFinite(numeric) || usdPrice == null || !Number.isFinite(usdPrice)) {
    return null;
  }
  return numeric * usdPrice;
}

/**
 * Formats a USD value for display, e.g. 1234.5 -> "$1,234.50".
 * Small values keep more precision so dust balances remain meaningful.
 */
export function formatUsd(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  const maximumFractionDigits = abs > 0 && abs < 0.01 ? 6 : 2;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits,
  }).format(value);
}

/**
 * Computes the maximum spendable amount for a token balance, reserving a
 * portion for gas when the token is the chain's native asset.
 *
 * @param balance Full token balance as a number or decimal string.
 * @param gasReserve Amount of native token to keep for gas (ignored for non-native tokens).
 * @param isNative Whether the token is the native gas token.
 */
export function computeMaxSpendable(
  balance: number | string,
  gasReserve: number | string,
  isNative: boolean,
): number {
  const bal = typeof balance === 'string' ? Number(balance) : balance;
  if (!Number.isFinite(bal) || bal <= 0) return 0;
  if (!isNative) return bal;

  const reserve = typeof gasReserve === 'string' ? Number(gasReserve) : gasReserve;
  const safeReserve = Number.isFinite(reserve) && reserve > 0 ? reserve : 0;
  const spendable = bal - safeReserve;
  return spendable > 0 ? spendable : 0;
}
