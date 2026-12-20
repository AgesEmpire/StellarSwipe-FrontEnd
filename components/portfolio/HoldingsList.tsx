"use client";

import { useMemo } from "react";

export interface Holding {
  symbol: string;
  name?: string;
  amount: number;
  price?: number | null;
  value?: number | null;
}

interface HoldingsListProps {
  holdings: Holding[];
  totalValue?: number | null;
  currency?: string;
}

function formatAmount(amount: number): string {
  return amount.toLocaleString(undefined, {
    maximumFractionDigits: 8,
  });
}

function formatCurrency(value: number, currency: string): string {
  try {
    return value.toLocaleString(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    });
  } catch {
    return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
  }
}

function formatPercent(percent: number): string {
  return `${percent.toFixed(2)}%`;
}

/**
 * Resolve a holding's value. Prefer an explicit value, otherwise derive it
 * from amount * price. Returns null when the price is unknown so we never
 * display a misleading share.
 */
function resolveValue(holding: Holding): number | null {
  if (typeof holding.value === "number" && Number.isFinite(holding.value)) {
    return holding.value;
  }
  if (
    typeof holding.price === "number" &&
    Number.isFinite(holding.price) &&
    Number.isFinite(holding.amount)
  ) {
    return holding.amount * holding.price;
  }
  return null;
}

export default function HoldingsList({
  holdings,
  totalValue,
  currency = "USD",
}: HoldingsListProps) {
  const { resolvedTotal, shares } = useMemo(() => {
    const values = holdings.map(resolveValue);
    const computedTotal = values.reduce<number>(
      (sum, value) => sum + (value ?? 0),
      0
    );
    const total =
      typeof totalValue === "number" && Number.isFinite(totalValue)
        ? totalValue
        : computedTotal;

    const percentages = values.map((value) => {
      if (value === null || !Number.isFinite(total) || total <= 0) {
        return null;
      }
      return (value / total) * 100;
    });

    return { resolvedTotal: total, shares: percentages };
  }, [holdings, totalValue]);

  if (holdings.length === 0) {
    return (
      <div className="text-sm text-muted-foreground">
        No holdings to display.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <ul className="divide-y rounded-md border">
        {holdings.map((holding, index) => {
          const value = resolveValue(holding);
          const share = shares[index];
          return (
            <li
              key={holding.symbol}
              className="flex items-center justify-between gap-4 px-4 py-3"
            >
              <div className="min-w-0">
                <div className="font-medium">{holding.symbol}</div>
                {holding.name ? (
                  <div className="truncate text-xs text-muted-foreground">
                    {holding.name}
                  </div>
                ) : null}
              </div>
              <div className="text-right">
                <div className="font-medium">
                  {formatAmount(holding.amount)} {holding.symbol}
                </div>
                <div className="text-xs text-muted-foreground">
                  {value === null ? (
                    <span title="Price unavailable">—</span>
                  ) : (
                    formatCurrency(value, currency)
                  )}
                  {" · "}
                  {share === null ? (
                    <span title="Share unavailable">—</span>
                  ) : (
                    formatPercent(share)
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="flex items-center justify-between px-4 text-sm text-muted-foreground">
        <span>Total</span>
        <span>{formatCurrency(resolvedTotal, currency)}</span>
      </div>
    </div>
  );
}
