import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface LiquidityPositionToken {
  symbol: string;
  logo?: string;
  decimals?: number;
}

export interface LiquidityPosition {
  id: string;
  pairAddress: string;
  token0: LiquidityPositionToken;
  token1: LiquidityPositionToken;
  /** Deposited amount of token0, as a decimal string in human units. */
  depositedAmount0: string;
  /** Deposited amount of token1, as a decimal string in human units. */
  depositedAmount1: string;
  /** Current total USD value of the position. */
  currentValueUsd: number;
  /** Unclaimed fees for token0, as a decimal string in human units. */
  unclaimedFees0: string;
  /** Unclaimed fees for token1, as a decimal string in human units. */
  unclaimedFees1: string;
  /** Unclaimed fees expressed in USD, if available. */
  unclaimedFeesUsd?: number;
  /** Optional share of the pool, as a percentage. */
  poolShare?: number;
}

export interface UseLiquidityPositionsResult {
  positions: LiquidityPosition[];
  isLoading: boolean;
  isRefreshing: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
  hasPositions: boolean;
}

export interface UseLiquidityPositionsOptions {
  /** Wallet address to fetch positions for. When empty/undefined, no fetch occurs. */
  address?: string | null;
  /** Optional custom fetcher. Defaults to the built-in API fetcher. */
  fetcher?: (address: string, signal?: AbortSignal) => Promise<LiquidityPosition[]>;
  /** Optional API base URL used by the default fetcher. */
  apiBaseUrl?: string;
}

async function defaultFetcher(
  address: string,
  signal?: AbortSignal,
  apiBaseUrl = '/api'
): Promise<LiquidityPosition[]> {
  const url = `${apiBaseUrl}/liquidity/positions?address=${encodeURIComponent(address)}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch liquidity positions (${response.status})`);
  }

  const data = await response.json();

  // Support both a bare array and a wrapped `{ positions: [...] }` payload.
  const rawPositions: unknown = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && 'positions' in data
      ? (data as { positions: unknown }).positions
      : [];

  if (!Array.isArray(rawPositions)) {
    return [];
  }

  return rawPositions.map(normalizePosition).filter((p): p is LiquidityPosition => p !== null);
}

function normalizePosition(raw: unknown): LiquidityPosition | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;

  const token0 = normalizeToken(r.token0);
  const token1 = normalizeToken(r.token1);
  if (!token0 || !token1) return null;

  const id = typeof r.id === 'string' && r.id ? r.id : `${token0.symbol}-${token1.symbol}-${r.pairAddress ?? ''}`;
  const pairAddress = typeof r.pairAddress === 'string' ? r.pairAddress : '';

  return {
    id,
    pairAddress,
    token0,
    token1,
    depositedAmount0: toDecimalString(r.depositedAmount0 ?? r.amount0),
    depositedAmount1: toDecimalString(r.depositedAmount1 ?? r.amount1),
    currentValueUsd: toNumber(r.currentValueUsd ?? r.valueUsd),
    unclaimedFees0: toDecimalString(r.unclaimedFees0 ?? r.fees0),
    unclaimedFees1: toDecimalString(r.unclaimedFees1 ?? r.fees1),
    unclaimedFeesUsd:
      r.unclaimedFeesUsd !== undefined && r.unclaimedFeesUsd !== null
        ? toNumber(r.unclaimedFeesUsd)
        : undefined,
    poolShare:
      r.poolShare !== undefined && r.poolShare !== null ? toNumber(r.poolShare) : undefined,
  };
}

function normalizeToken(raw: unknown): LiquidityPositionToken | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  const symbol = typeof t.symbol === 'string' ? t.symbol : '';
  if (!symbol) return null;
  return {
    symbol,
    logo: typeof t.logo === 'string' ? t.logo : typeof t.logoUrl === 'string' ? t.logoUrl : undefined,
    decimals: typeof t.decimals === 'number' ? t.decimals : undefined,
  };
}

function toDecimalString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '0';
}

function toNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function useLiquidityPositions(
  options: UseLiquidityPositionsOptions = {}
): UseLiquidityPositionsResult {
  const { address, fetcher, apiBaseUrl } = options;

  const [positions, setPositions] = useState<LiquidityPosition[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);

  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const hasLoadedRef = useRef(false);

  const normalizedAddress = useMemo(
    () => (typeof address === 'string' ? address.trim() : ''),
    [address]
  );

  const fetchPositions = useCallback(
    async (isRefresh: boolean) => {
      if (!normalizedAddress) {
        abortControllerRef.current?.abort();
        abortControllerRef.current = null;
        hasLoadedRef.current = false;
        setPositions([]);
        setError(null);
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }

      // Cancel any in-flight request before starting a new one.
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const requestId = ++requestIdRef.current;

      if (isRefresh && hasLoadedRef.current) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        const load = fetcher
          ? (addr: string, signal?: AbortSignal) => fetcher(addr, signal)
          : (addr: string, signal?: AbortSignal) => defaultFetcher(addr, signal, apiBaseUrl);

        const result = await load(normalizedAddress, controller.signal);

        // Ignore stale responses.
        if (requestId !== requestIdRef.current) return;

        setPositions(Array.isArray(result) ? result : []);
        hasLoadedRef.current = true;
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (err instanceof Error && err.name === 'AbortError') return;

        setError(err instanceof Error ? err : new Error('Failed to fetch liquidity positions'));
      } finally {
        if (requestId === requestIdRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [normalizedAddress, fetcher, apiBaseUrl]
  );

  // Re-run whenever the wallet address changes (including connect/disconnect).
  useEffect(() => {
    void fetchPositions(false);

    return () => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, [fetchPositions]);

  const refetch = useCallback(async () => {
    await fetchPositions(true);
  }, [fetchPositions]);

  return {
    positions,
    isLoading,
    isRefreshing,
    error,
    refetch,
    hasPositions: positions.length > 0,
  };
}

export default useLiquidityPositions;