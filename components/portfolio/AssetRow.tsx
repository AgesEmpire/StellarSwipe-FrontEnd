"use client";

import { useState } from "react";

export type BalanceStatus = "ok" | "missing" | "stale" | "uninterpretable";

export interface AssetBalance {
  status: BalanceStatus;
  /** Raw balance value when status is "ok". */
  amount?: number;
  /** Human-readable reason when status is not "ok". */
  reason?: string;
  /** Timestamp (ms) of the last successful balance read, used for stale data. */
  updatedAt?: number;
}

export interface AssetRowProps {
  symbol: string;
  name?: string;
  balance: AssetBalance;
  /** Called when the user retries loading this asset's balance. */
  onRetry?: (symbol: string) => void | Promise<void>;
  /** Optional price to render a fiat value for a real balance. */
  price?: number;
}

function formatAmount(amount: number): string {
  return amount.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 8,
  });
}

function unavailableLabel(status: BalanceStatus): string {
  switch (status) {
    case "missing":
      return "Balance unavailable";
    case "stale":
      return "Balance may be out of date";
    case "uninterpretable":
      return "Balance could not be read";
    default:
      return "Balance unavailable";
  }
}

export default function AssetRow({
  symbol,
  name,
  balance,
  onRetry,
  price,
}: AssetRowProps) {
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  const isAvailable = balance.status === "ok" && typeof balance.amount === "number";

  async function handleRetry() {
    if (!onRetry || retrying) return;
    setRetrying(true);
    setRetryError(null);
    try {
      await onRetry(symbol);
    } catch (err) {
      setRetryError(
        err instanceof Error && err.message
          ? err.message
          : "Retry failed. Please try again."
      );
    } finally {
      setRetrying(false);
    }
  }

  return (
    <div
      className="flex items-center justify-between gap-4 rounded-lg border border-gray-200 px-4 py-3"
      data-testid={`asset-row-${symbol}`}
      data-balance-status={balance.status}
    >
      <div className="min-w-0">
        <div className="font-medium text-gray-900">{symbol}</div>
        {name ? (
          <div className="truncate text-sm text-gray-500">{name}</div>
        ) : null}
      </div>

      <div className="text-right">
        {isAvailable ? (
          <>
            <div className="font-medium text-gray-900">
              {formatAmount(balance.amount as number)} {symbol}
            </div>
            {typeof price === "number" ? (
              <div className="text-sm text-gray-500">
                ${formatAmount((balance.amount as number) * price)}
              </div>
            ) : null}
          </>
        ) : (
          <div className="flex flex-col items-end gap-1">
            <div className="text-sm font-medium text-amber-700">
              {unavailableLabel(balance.status)}
            </div>
            <div className="text-xs text-gray-500">
              {balance.reason ??
                (balance.status === "stale" && balance.updatedAt
                  ? `Last updated ${new Date(balance.updatedAt).toLocaleString()}`
                  : "This balance is not a confirmed zero.")}
            </div>
            {onRetry ? (
              <button
                type="button"
                onClick={handleRetry}
                disabled={retrying}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                aria-label={`Retry loading ${symbol} balance`}
              >
                {retrying ? "Retrying…" : "Retry"}
              </button>
            ) : null}
            {retryError ? (
              <div className="text-xs text-red-600" role="alert">
                {retryError}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
