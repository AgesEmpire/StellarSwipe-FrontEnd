import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useWatchlist } from '@/hooks/useWatchlist';

interface TokenPair {
  id: string;
  baseToken: {
    symbol: string;
    name: string;
    logo?: string;
  };
  quoteToken: {
    symbol: string;
    name: string;
    logo?: string;
  };
}

interface PairPrice {
  price: number;
  change24h: number;
}

const formatPrice = (price: number): string => {
  if (price >= 1) {
    return `$${price.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `$${price.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 8,
  })}`;
};

const formatChange = (change: number): string => {
  const sign = change >= 0 ? '+' : '';
  return `${sign}${change.toFixed(2)}%`;
};

export default function WatchlistPage() {
  const { favorites, removeFavorite, isLoaded } = useWatchlist();
  const [prices, setPrices] = useState<Record<string, PairPrice>>({});
  const [loadingPrices, setLoadingPrices] = useState(false);

  useEffect(() => {
    if (!isLoaded || favorites.length === 0) {
      setPrices({});
      return;
    }

    let cancelled = false;

    const fetchPrices = async () => {
      setLoadingPrices(true);
      try {
        const results: Record<string, PairPrice> = {};
        await Promise.all(
          favorites.map(async (pair: TokenPair) => {
            try {
              const res = await fetch(
                `/api/prices?base=${encodeURIComponent(
                  pair.baseToken.symbol
                )}&quote=${encodeURIComponent(pair.quoteToken.symbol)}`
              );
              if (!res.ok) return;
              const data = await res.json();
              if (typeof data?.price === 'number') {
                results[pair.id] = {
                  price: data.price,
                  change24h:
                    typeof data.change24h === 'number' ? data.change24h : 0,
                };
              }
            } catch {
              // Ignore individual pair fetch failures
            }
          })
        );
        if (!cancelled) {
          setPrices(results);
        }
      } finally {
        if (!cancelled) {
          setLoadingPrices(false);
        }
      }
    };

    fetchPrices();

    return () => {
      cancelled = true;
    };
  }, [favorites, isLoaded]);

  if (!isLoaded) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-8">
        <h1 className="mb-6 text-2xl font-bold">Watchlist</h1>
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-16 animate-pulse rounded-lg bg-gray-100"
            />
          ))}
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Watchlist</h1>
        {favorites.length > 0 && (
          <span className="text-sm text-gray-500">
            {favorites.length} {favorites.length === 1 ? 'pair' : 'pairs'}
          </span>
        )}
      </div>

      {favorites.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-gray-300 px-6 py-16 text-center">
          <svg
            className="mb-4 h-12 w-12 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.562.562 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z"
            />
          </svg>
          <h2 className="mb-2 text-lg font-semibold">
            No favorite pairs yet
          </h2>
          <p className="mb-6 max-w-sm text-sm text-gray-500">
            Star token pairs from the swap interface or token search to keep
            track of their prices and 24h changes here.
          </p>
          <Link
            href="/"
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
          >
            Go to Swap
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-gray-200 rounded-lg border border-gray-200">
          {favorites.map((pair: TokenPair) => {
            const pairPrice = prices[pair.id];
            const change = pairPrice?.change24h ?? 0;
            const isPositive = change >= 0;

            return (
              <li
                key={pair.id}
                className="flex items-center justify-between gap-4 px-4 py-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex -space-x-2">
                    {pair.baseToken.logo ? (
                      <img
                        src={pair.baseToken.logo}
                        alt={pair.baseToken.symbol}
                        className="h-8 w-8 rounded-full border-2 border-white bg-gray-100 object-cover"
                      />
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-gray-200 text-xs font-semibold text-gray-600">
                        {pair.baseToken.symbol.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    {pair.quoteToken.logo ? (
                      <img
                        src={pair.quoteToken.logo}
                        alt={pair.quoteToken.symbol}
                        className="h-8 w-8 rounded-full border-2 border-white bg-gray-100 object-cover"
                      />
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-gray-200 text-xs font-semibold text-gray-600">
                        {pair.quoteToken.symbol.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {pair.baseToken.symbol}/{pair.quoteToken.symbol}
                    </p>
                    <p className="truncate text-xs text-gray-500">
                      {pair.baseToken.name} / {pair.quoteToken.name}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    {loadingPrices && !pairPrice ? (
                      <div className="h-5 w-24 animate-pulse rounded bg-gray-100" />
                    ) : pairPrice ? (
                      <p className="font-medium">
                        {formatPrice(pairPrice.price)}
                      </p>
                    ) : (
                      <p className="text-sm text-gray-400">—</p>
                    )}
                    {pairPrice && (
                      <p
                        className={`text-sm font-medium ${
                          isPositive ? 'text-green-600' : 'text-red-600'
                        }`}
                      >
                        {formatChange(change)}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFavorite(pair.id)}
                    aria-label={`Remove ${pair.baseToken.symbol}/${pair.quoteToken.symbol} from watchlist`}
                    className="rounded-full p-2 text-yellow-500 transition-colors hover:bg-gray-100"
                  >
                    <svg
                      className="h-5 w-5"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10.788 3.21c.448-1.077 1.976-1.077 2.424 0l2.082 5.006 5.404.434c1.164.093 1.636 1.545.749 2.305l-4.117 3.527 1.257 5.273c.271 1.136-.964 2.033-1.96 1.425L12 18.354 7.373 21.18c-.996.608-2.231-.29-1.96-1.425l1.257-5.273-4.117-3.527c-.887-.76-.415-2.212.749-2.305l5.404-.434 2.082-5.005Z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}