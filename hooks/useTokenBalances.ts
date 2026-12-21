import { useCallback, useEffect, useRef, useState } from 'react';
import { useAccount, useBalance } from 'wagmi';
import { formatUnits, parseUnits } from 'viem';

const REFRESH_INTERVAL_MS = 30_000;

// Native gas reserve kept back when the user clicks MAX.
const GAS_RESERVE_ETH = '0.005';

export interface TokenBalance {
  /** Raw balance in the token's smallest unit. */
  value: bigint;
  /** Human readable balance, e.g. "1.2345". */
  formatted: string;
  /** USD equivalent of the balance, or null while unavailable. */
  usdValue: number | null;
  /** True while the balance or its USD price is still loading. */
  isLoading: boolean;
}

export interface UseTokenBalancesResult {
  /** Native token balance for the connected wallet. */
  nativeBalance: TokenBalance;
  /** ERC-20 balance keyed by lowercase token address. */
  tokenBalances: Record<string, TokenBalance>;
  /** True while any balance is still being fetched. */
  isLoading: boolean;
  /** Manually trigger a refresh of balances and prices. */
  refresh: () => void;
  /**
   * Returns the maximum amount the user can swap for the given token,
   * subtracting a gas reserve for the native token.
   */
  getMaxAmount: (tokenAddress?: string, decimals?: number) => string;
}

interface PriceResponse {
  [address: string]: { usd?: number };
}

const EMPTY_BALANCE: TokenBalance = {
  value: 0n,
  formatted: '0',
  usdValue: null,
  isLoading: false,
};

/**
 * Fetches the connected wallet's native and ERC-20 token balances along with
 * their USD equivalents, refreshing automatically every 30 seconds.
 */
export function useTokenBalances(
  tokenAddresses: string[] = [],
  nativeSymbol = 'ETH',
  nativeDecimals = 18,
): UseTokenBalancesResult {
  const { address, isConnected } = useAccount();
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [tokenBalances, setTokenBalances] = useState<Record<string, TokenBalance>>({});
  const [isFetchingTokens, setIsFetchingTokens] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const mountedRef = useRef(true);

  const {
    data: nativeData,
    isLoading: isNativeLoading,
    refetch: refetchNative,
  } = useBalance({
    address,
    query: {
      enabled: Boolean(address && isConnected),
      refetchInterval: REFRESH_INTERVAL_MS,
    },
  });

  const normalizedAddresses = tokenAddresses
    .filter(Boolean)
    .map((addr) => addr.toLowerCase());

  const refresh = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
    void refetchNative();
  }, [refetchNative]);

  // Fetch USD prices for the native token and all tracked ERC-20 tokens.
  useEffect(() => {
    if (!isConnected) {
      setPrices({});
      return;
    }

    let cancelled = false;

    const fetchPrices = async () => {
      try {
        const ids = [nativeSymbol.toLowerCase(), ...normalizedAddresses].join(',');
        const res = await fetch(`/api/token-prices?ids=${encodeURIComponent(ids)}`);
        if (!res.ok) return;
        const data = (await res.json()) as PriceResponse;
        if (cancelled) return;

        const next: Record<string, number> = {};
        for (const [key, entry] of Object.entries(data)) {
          if (typeof entry?.usd === 'number') {
            next[key.toLowerCase()] = entry.usd;
          }
        }
        setPrices(next);
      } catch {
        // Price feed failures should not break balance display.
      }
    };

    void fetchPrices();
    const interval = setInterval(fetchPrices, REFRESH_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [isConnected, nativeSymbol, normalizedAddresses.join(','), refreshTick]);

  // Fetch ERC-20 balances for the tracked token addresses.
  useEffect(() => {
    if (!address || !isConnected || normalizedAddresses.length === 0) {
      setTokenBalances({});
      return;
    }

    let cancelled = false;
    setIsFetchingTokens(true);

    const fetchBalances = async () => {
      try {
        const res = await fetch(
          `/api/token-balances?address=${address}&tokens=${normalizedAddresses.join(',')}`,
        );
        if (!res.ok) return;
        const data = (await res.json()) as Record<
          string,
          { value: string; decimals: number }
        >;
        if (cancelled) return;

        const next: Record<string, TokenBalance> = {};
        for (const [key, entry] of Object.entries(data)) {
          const value = BigInt(entry.value ?? '0');
          next[key.toLowerCase()] = {
            value,
            formatted: formatUnits(value, entry.decimals ?? 18),
            usdValue: null,
            isLoading: false,
          };
        }
        setTokenBalances(next);
      } catch {
        // Ignore transient balance fetch errors.
      } finally {
        if (!cancelled) setIsFetchingTokens(false);
      }
    };

    void fetchBalances();
    const interval = setInterval(fetchBalances, REFRESH_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [address, isConnected, normalizedAddresses.join(','), refreshTick]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const nativeValue = nativeData?.value ?? 0n;
  const nativeFormatted = nativeData
    ? formatUnits(nativeValue, nativeData.decimals ?? nativeDecimals)
    : '0';
  const nativePrice = prices[nativeSymbol.toLowerCase()];
  const nativeUsd =
    nativePrice !== undefined ? Number(nativeFormatted) * nativePrice : null;

  const nativeBalance: TokenBalance = {
    value: nativeValue,
    formatted: nativeFormatted,
    usdValue: nativeUsd,
    isLoading: isNativeLoading || (isConnected && nativePrice === undefined),
  };

  const enrichedTokens: Record<string, TokenBalance> = {};
  for (const addr of normalizedAddresses) {
    const base = tokenBalances[addr] ?? EMPTY_BALANCE;
    const price = prices[addr];
    enrichedTokens[addr] = {
      ...base,
      usdValue: price !== undefined ? Number(base.formatted) * price : null,
      isLoading: isFetchingTokens || (isConnected && price === undefined),
    };
  }

  const isLoading =
    nativeBalance.isLoading ||
    isFetchingTokens ||
    Object.values(enrichedTokens).some((b) => b.isLoading);

  const getMaxAmount = useCallback(
    (tokenAddress?: string, decimals = 18): string => {
      if (!tokenAddress) {
        const reserve = parseUnits(GAS_RESERVE_ETH, nativeDecimals);
        const available = nativeValue > reserve ? nativeValue - reserve : 0n;
        return formatUnits(available, nativeDecimals);
      }
      const balance = tokenBalances[tokenAddress.toLowerCase()];
      if (!balance) return '0';
      return formatUnits(balance.value, decimals);
    },
    [nativeValue, nativeDecimals, tokenBalances],
  );

  return {
    nativeBalance,
    tokenBalances: enrichedTokens,
    isLoading,
    refresh,
    getMaxAmount,
  };
}

export default useTokenBalances;
