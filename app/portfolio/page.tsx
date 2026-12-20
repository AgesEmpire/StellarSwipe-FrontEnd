"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type BalanceStatus = "ok" | "missing" | "stale" | "uninterpretable";

interface AssetBalance {
  symbol: string;
  name: string;
  balance: number | null;
  status: BalanceStatus;
  reason?: string;
  updatedAt?: string;
}

interface PortfolioResponse {
  assets: AssetBalance[];
}

const STATUS_LABEL: Record<BalanceStatus, string> = {
  ok: "",
  missing: "Balance unavailable",
  stale: "Balance is stale",
  uninterpretable: "Balance could not be interpreted",
};

function formatBalance(asset: AssetBalance): string {
  if (asset.status !== "ok" || asset.balance === null) {
    return "—";
  }
  return asset.balance.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 6,
  });
}

export default function PortfolioPage() {
  const [assets, setAssets] = useState<AssetBalance[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState<Record<string, boolean>>({});

  const loadPortfolio = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/portfolio", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`Request failed with status ${res.status}`);
      }
      const data = (await res.json()) as PortfolioResponse;
      setAssets(Array.isArray(data.assets) ? data.assets : []);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Unable to load portfolio"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPortfolio();
  }, [loadPortfolio]);

  const retryAsset = useCallback(async (symbol: string) => {
    setRetrying((prev) => ({ ...prev, [symbol]: true }));
    try {
      const res = await fetch(
        `/api/portfolio/asset/${encodeURIComponent(symbol)}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        throw new Error(`Request failed with status ${res.status}`);
      }
      const updated = (await res.json()) as AssetBalance;
      setAssets((prev) =>
        prev.map((asset) => (asset.symbol === symbol ? updated : asset))
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Retry failed";
      setAssets((prev) =>
        prev.map((asset) =>
          asset.symbol === symbol
            ? { ...asset, reason: message }
            : asset
        )
      );
    } finally {
      setRetrying((prev) => ({ ...prev, [symbol]: false }));
    }
  }, []);

  const total = useMemo(
    () =>
      assets.reduce(
        (sum, asset) =>
          asset.status === "ok" && asset.balance !== null
            ? sum + asset.balance
            : sum,
        0
      ),
    [assets]
  );

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Portfolio</h1>
        <button
          type="button"
          onClick={() => void loadPortfolio()}
          disabled={loading}
          className="rounded border px-3 py-1 text-sm disabled:opacity-50"
        >
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </header>

      {loadError && (
        <div
          role="alert"
          className="mb-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700"
        >
          {loadError}
        </div>
      )}

      {loading && assets.length === 0 ? (
        <p className="text-sm text-gray-500">Loading portfolio…</p>
      ) : assets.length === 0 ? (
        <p className="text-sm text-gray-500">No assets found.</p>
      ) : (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="py-2">Asset</th>
              <th className="py-2">Balance</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {assets.map((asset) => {
              const unavailable = asset.status !== "ok";
              const isRetrying = Boolean(retrying[asset.symbol]);
              return (
                <tr key={asset.symbol} className="border-b">
                  <td className="py-2">
                    <span className="font-medium">{asset.symbol}</span>
                    {asset.name && (
                      <span className="ml-2 text-gray-500">{asset.name}</span>
                    )}
                  </td>
                  <td className="py-2">
                    {unavailable ? (
                      <span className="text-gray-500">—</span>
                    ) : (
                      formatBalance(asset)
                    )}
                  </td>
                  <td className="py-2">
                    {unavailable ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-amber-700">
                          {STATUS_LABEL[asset.status]}
                          {asset.reason ? `: ${asset.reason}` : ""}
                        </span>
                        <button
                          type="button"
                          onClick={() => void retryAsset(asset.symbol)}
                          disabled={isRetrying}
                          className="rounded border px-2 py-0.5 text-xs disabled:opacity-50"
                        >
                          {isRetrying ? "Retrying…" : "Retry"}
                        </button>
                      </div>
                    ) : (
                      <span className="text-green-700">Available</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {assets.length > 0 && (
        <p className="mt-4 text-sm text-gray-600">
          Total available balance: {total.toLocaleString()}
        </p>
      )}
    </main>
  );
}
