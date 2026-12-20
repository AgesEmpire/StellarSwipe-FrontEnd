"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Real-time pool reserve updates via polling (#1211).
 *
 * Polls `/api/pool-reserves` on an interval while `enabled` is true, pausing
 * automatically when the tab is hidden to avoid wasted requests, and
 * resuming (with an immediate refresh) when it becomes visible again.
 */
export interface PoolReserves {
  pair: string;
  reserveA: number;
  reserveB: number;
  price: number | null;
  updatedAt: string;
}

export interface UsePoolReservesResult {
  data: PoolReserves | null;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
}

export function usePoolReserves(
  pair: string | null | undefined,
  options: { intervalMs?: number; enabled?: boolean } = {}
): UsePoolReservesResult {
  const { intervalMs = 5000, enabled = true } = options;
  const [data, setData] = useState<PoolReserves | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isError, setIsError] = useState(false);
  const requestIdRef = useRef(0);

  function fetchOnce(currentPair: string) {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    fetch(`/api/pool-reserves?pair=${encodeURIComponent(currentPair)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        return res.json();
      })
      .then((json: PoolReserves) => {
        if (requestIdRef.current !== requestId) return; // stale response
        setData(json);
        setIsError(false);
      })
      .catch(() => {
        if (requestIdRef.current !== requestId) return;
        setIsError(true);
      })
      .finally(() => {
        if (requestIdRef.current === requestId) setIsLoading(false);
      });
  }

  useEffect(() => {
    if (!enabled || !pair) return;

    fetchOnce(pair);
    let timer: ReturnType<typeof setInterval> | null = null;

    function startPolling() {
      if (timer) return;
      timer = setInterval(() => fetchOnce(pair), intervalMs);
    }
    function stopPolling() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    function handleVisibilityChange() {
      if (typeof document === "undefined") return;
      if (document.visibilityState === "hidden") {
        stopPolling();
      } else {
        fetchOnce(pair);
        startPolling();
      }
    }

    startPolling();
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }

    return () => {
      stopPolling();
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pair, intervalMs, enabled]);

  return {
    data,
    isLoading,
    isError,
    refetch: () => {
      if (pair) fetchOnce(pair);
    },
  };
}
