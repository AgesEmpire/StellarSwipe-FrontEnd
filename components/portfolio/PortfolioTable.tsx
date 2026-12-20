"use client";

import { useCallback, useState } from "react";

export type BalanceStatus = "ok" | "missing" | "stale" | "uninterpretable";

export interface PortfolioAsset {
  symbol: string;
  name?: string;
  balance: number | null;
  valueUsd?: number | null;
  status?: BalanceStatus;
  reason?: string;
  onRetry?: () => Promise<void> | void;
}

interface PortfolioTableProps {
  assets: PortfolioAsset[];
  onRetryAsset?: (symbol: string) => Promise<void> | void;
}

const STATUS_LABEL: Record<Exclude<BalanceStatus, "ok">, string> = {
  missing: "Balance unavailable",
  stale: "Balance is stale",
  uninterpretable: "Balance could not be read",
};

function formatUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatBalance(balance: number | null | undefined): string {
  if (balance === null || balance === undefined || Number.isNaN(balance)) return "—";
  return balance.toLocaleString("en-US", { maximumFractionDigits: 8 });
}

export default function PortfolioTable({ assets, onRetryAsset }: PortfolioTableProps) {
  const [retrying, setRetrying] = useState<Record<string, boolean>>({});

  const handleRetry = useCallback(
    async (asset: PortfolioAsset) => {
      const retry = asset.onRetry ?? onRetryAsset;
      if (!retry) return;
      setRetrying((prev) => ({ ...prev, [asset.symbol]: true }));
      try {
        await retry(asset.symbol);
      } finally {
        setRetrying((prev) => ({ ...prev, [asset.symbol]: false }));
      }
    },
    [onRetryAsset],
  );

  if (!assets.length) {
    return (
      <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        No assets in this portfolio yet.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-muted-foreground">
            <th className="px-4 py-2 font-medium">Asset</th>
            <th className="px-4 py-2 font-medium">Balance</th>
            <th className="px-4 py-2 font-medium text-right">Value</th>
          </tr>
        </thead>
        <tbody>
          {assets.map((asset) => {
            const status = asset.status ?? "ok";
            const unavailable = status !== "ok";
            const isRetrying = Boolean(retrying[asset.symbol]);
            const canRetry = Boolean(asset.onRetry ?? onRetryAsset);

            return (
              <tr key={asset.symbol} className="border-b last:border-b-0">
                <td className="px-4 py-2">
                  <div className="font-medium">{asset.symbol}</div>
                  {asset.name ? (
                    <div className="text-xs text-muted-foreground">{asset.name}</div>
                  ) : null}
                </td>
                <td className="px-4 py-2">
                  {unavailable ? (
                    <div className="flex flex-col gap-1">
                      <span className="text-amber-600 dark:text-amber-400">
                        {STATUS_LABEL[status]}
                      </span>
                      {asset.reason ? (
                        <span className="text-xs text-muted-foreground">{asset.reason}</span>
                      ) : null}
                      {canRetry ? (
                        <button
                          type="button"
                          onClick={() => handleRetry(asset)}
                          disabled={isRetrying}
                          className="w-fit rounded border px-2 py-0.5 text-xs font-medium hover:bg-muted disabled:opacity-50"
                        >
                          {isRetrying ? "Retrying…" : "Retry"}
                        </button>
                      ) : null}
                    </div>
                  ) : (
                    <span>{formatBalance(asset.balance)}</span>
                  )}
                </td>
                <td className="px-4 py-2 text-right">
                  {unavailable ? (
                    <span className="text-muted-foreground">—</span>
                  ) : (
                    <span>{formatUsd(asset.valueUsd)}</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
