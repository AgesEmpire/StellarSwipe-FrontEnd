import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type PriceTimeRange = '1H' | '1D' | '1W' | '1M';

export interface PriceCandle {
  /** Unix timestamp in milliseconds for the candle bucket */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface UseTokenPriceHistoryOptions {
  /** Base token symbol or address, e.g. "ETH" */
  baseToken?: string;
  /** Quote token symbol or address, e.g. "USDC" */
  quoteToken?: string;
  /** Selected time range for the chart */
  range?: PriceTimeRange;
  /** Optional polling interval in ms. Defaults to 60s. Set 0 to disable polling. */
  refreshInterval?: number;
  /** Optional custom fetcher, useful for tests or alternative data sources */
  fetcher?: (params: {
    baseToken: string;
    quoteToken: string;
    range: PriceTimeRange;
    signal?: AbortSignal;
  }) => Promise<PriceCandle[]>;
}

export interface UseTokenPriceHistoryResult {
  candles: PriceCandle[];
  isLoading: boolean;
  error: Error | null;
  range: PriceTimeRange;
  setRange: (range: PriceTimeRange) => void;
  refetch: () => void;
}

export const PRICE_TIME_RANGES: PriceTimeRange[] = ['1H', '1D', '1W', '1M'];

const RANGE_TO_SECONDS: Record<PriceTimeRange, number> = {
  '1H': 60 * 60,
  '1D': 24 * 60 * 60,
  '1W': 7 * 24 * 60 * 60,
  '1M': 30 * 24 * 60 * 60,
};

const RANGE_TO_BUCKET_SECONDS: Record<PriceTimeRange, number> = {
  '1H': 60,
  '1D': 15 * 60,
  '1W': 60 * 60,
  '1M': 4 * 60 * 60,
};

async function defaultFetcher({
  baseToken,
  quoteToken,
  range,
  signal,
}: {
  baseToken: string;
  quoteToken: string;
  range: PriceTimeRange;
  signal?: AbortSignal;
}): Promise<PriceCandle[]> {
  const now = Math.floor(Date.now() / 1000);
  const from = now - RANGE_TO_SECONDS[range];
  const resolution = RANGE_TO_BUCKET_SECONDS[range];

  const params = new URLSearchParams({
    base: baseToken,
    quote: quoteToken,
    from: String(from),
    to: String(now),
    resolution: String(resolution),
  });

  const response = await fetch(`/api/token-price-history?${params.toString()}`, {
    signal,
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch price history (${response.status})`);
  }

  const data = (await response.json()) as unknown;

  if (!Array.isArray(data)) {
    return [];
  }

  return data
    .map((entry) => {
      const item = entry as Record<string, unknown>;
      const time = Number(item.time ?? item.timestamp ?? item.t ?? 0);
      const open = Number(item.open ?? item.o ?? 0);
      const high = Number(item.high ?? item.h ?? 0);
      const low = Number(item.low ?? item.l ?? 0);
      const close = Number(item.close ?? item.c ?? 0);
      const volume = item.volume ?? item.v;

      return {
        time: time < 1e12 ? time * 1000 : time,
        open,
        high,
        low,
        close,
        volume: volume === undefined ? undefined : Number(volume),
      };
    })
    .filter(
      (candle) =>
        Number.isFinite(candle.time) &&
        Number.isFinite(candle.open) &&
        Number.isFinite(candle.high) &&
        Number.isFinite(candle.low) &&
        Number.isFinite(candle.close),
    )
    .sort((a, b) => a.time - b.time);
}

/**
 * Fetches OHLC price history for a token pair and time range.
 * Used by the swap page price chart to render line and candlestick views.
 */
export function useTokenPriceHistory({
  baseToken,
  quoteToken,
  range: controlledRange,
  refreshInterval = 60_000,
  fetcher = defaultFetcher,
}: UseTokenPriceHistoryOptions): UseTokenPriceHistoryResult {
  const [internalRange, setInternalRange] = useState<PriceTimeRange>(
    controlledRange ?? '1D',
  );
  const range = controlledRange ?? internalRange;

  const [candles, setCandles] = useState<PriceCandle[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [refetchNonce, setRefetchNonce] = useState(0);

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const setRange = useCallback((next: PriceTimeRange) => {
    setInternalRange(next);
  }, []);

  const refetch = useCallback(() => {
    setRefetchNonce((n) => n + 1);
  }, []);

  const hasPair = Boolean(baseToken && quoteToken);

  useEffect(() => {
    if (!hasPair || !baseToken || !quoteToken) {
      setCandles([]);
      setError(null);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    const load = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const result = await fetcherRef.current({
          baseToken,
          quoteToken,
          range,
          signal: controller.signal,
        });

        if (!cancelled) {
          setCandles(result);
        }
      } catch (err) {
        if (cancelled || (err as Error)?.name === 'AbortError') {
          return;
        }
        setError(err instanceof Error ? err : new Error(String(err)));
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void load();

    let intervalId: ReturnType<typeof setInterval> | undefined;
    if (refreshInterval > 0) {
      intervalId = setInterval(() => {
        void load();
      }, refreshInterval);
    }

    return () => {
      cancelled = true;
      controller.abort();
      if (intervalId !== undefined) {
        clearInterval(intervalId);
      }
    };
  }, [baseToken, quoteToken, range, refreshInterval, refetchNonce, hasPair]);

  return useMemo(
    () => ({
      candles,
      isLoading,
      error,
      range,
      setRange,
      refetch,
    }),
    [candles, isLoading, error, range, setRange, refetch],
  );
}

export default useTokenPriceHistory;
