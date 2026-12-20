"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "@/lib/toast";
import { useWatchlistStore } from "@/store/useWatchlistStore";

const FAVORITE_PAIRS_STORAGE_KEY = "watchlist:favorite-pairs";

function readFavoritePairs(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(FAVORITE_PAIRS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

function writeFavoritePairs(pairs: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      FAVORITE_PAIRS_STORAGE_KEY,
      JSON.stringify(pairs)
    );
  } catch {
    // Storage may be unavailable (private mode, quota exceeded); fail silently.
  }
}

export function useWatchlistActions() {
  const addWatchlist = useWatchlistStore((state) => state.addWatchlist);
  const removeWatchlist = useWatchlistStore((state) => state.removeWatchlist);
  const toggleWatchlist = useWatchlistStore((state) => state.toggleWatchlist);
  const hasWatchlist = useWatchlistStore((state) => state.hasWatchlist);

  const [favoritePairs, setFavoritePairs] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setFavoritePairs(readFavoritePairs());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    writeFavoritePairs(favoritePairs);
  }, [favoritePairs, hydrated]);

  const isFavorite = useCallback(
    (pairId: string) => favoritePairs.includes(pairId),
    [favoritePairs]
  );

  const addFavorite = useCallback(
    (pairId: string, label?: string) => {
      setFavoritePairs((prev) => {
        if (prev.includes(pairId)) return prev;
        return [...prev, pairId];
      });
      toast.success("Added to watchlist", {
        description: `${label ?? pairId} added to your watchlist.`,
        duration: 2500,
      });
    },
    []
  );

  const removeFavorite = useCallback(
    (pairId: string, label?: string) => {
      setFavoritePairs((prev) => prev.filter((id) => id !== pairId));
      toast.info("Removed from watchlist", {
        description: `${label ?? pairId} was removed from your watchlist.`,
        duration: 2500,
        action: {
          label: "Undo",
          onClick: () => {
            setFavoritePairs((prev) =>
              prev.includes(pairId) ? prev : [...prev, pairId]
            );
          },
        },
      });
    },
    []
  );

  const toggleFavorite = useCallback(
    (pairId: string, label?: string) => {
      if (isFavorite(pairId)) {
        removeFavorite(pairId, label);
        return false;
      }
      addFavorite(pairId, label);
      return true;
    },
    [isFavorite, addFavorite, removeFavorite]
  );

  const watchlistItem = useCallback(
    (symbol: string) => {
      addWatchlist(symbol);
      toast.success("Added to watchlist", {
        description: `${symbol} added to your watchlist.`,
        duration: 2500,
      });
    },
    [addWatchlist]
  );

  const unwatchlist = useCallback(
    (symbol: string, label: string) => {
      removeWatchlist(symbol);
      toast.info("Removed from watchlist", {
        description: `${label} was removed from your watchlist.`,
        duration: 2500,
        action: {
          label: "Undo",
          onClick: () => {
            toggleWatchlist(symbol);
          },
        },
      });
    },
    [removeWatchlist]
  );

  const toggleWatchlistWithUndo = useCallback(
    (symbol: string, label: string) => {
      if (hasWatchlist(symbol)) {
        return unwatchlist(symbol, label);
      }
      watchlistItem(symbol);
      return null;
    },
    [watchlistItem, unwatchlist, hasWatchlist]
  );

  return {
    addWatchlist: watchlistItem,
    removeWatchlist: unwatchlist,
    toggleWatchlist: (symbol: string, label: string) =>
      toggleWatchlistWithUndo(symbol, label),
    hasWatchlist,
    favoritePairs,
    isFavorite,
    addFavorite,
    removeFavorite,
    toggleFavorite,
  };
}