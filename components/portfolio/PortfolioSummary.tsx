"use client";

import { useMemo } from "react";

export interface Holding {
  symbol: string;
  name?: string;
  amount: number;
  price?: number | null;
  value?: number | null;
}

interface PortfolioSummaryProps {
  holdings: Holding[];
  totalValue?: number | null;
  currency?: string;
}

function formatCurrency(value: number, currency = "USD"): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return value.toFixed(2);
  }
}

function formatPercent(value: number): string {
  return `${value.toFixed(2)}%`;
}

function resolveHoldingValue(holding: Holding): number | null {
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

export default function PortfolioSummary({
  holdings,
  totalValue,
  currency = "USD",
}: PortfolioSummaryProps) {
  const rows = useMemo(() => {
    const resolved = holdings.map((holding) => ({
      holding,
      value: resolveHoldingValue(holding),
    }));

    const computedTotal = resolved.reduce(
      (sum, row) => sum + (row.value ?? 0),
      0
    );

    const displayTotal =
      typeof totalValue === "number" && Number.isFinite(totalValue)
        ? totalValue
        : computedTotal;

    const hasPositiveTotal = displayTotal > 0;

    return {
      displayTotal,
      rows: resolved.map(({ holding, value }) => {
        const share =
          value !== null && hasPositiveTotal
            ? (value / displayTotal) * 100
            : null;
        return { holding, value, share };
      }),
    };
  }, [holdings, totalValue]);

  return (
    <section aria-label="Portfolio summary">
      <header>
        <h2>Holdings</h2>
        <p>
          Total value: <strong>{formatCurrency(rows.displayTotal, currency)}</strong>
        </p>
      </header>
      <table>
        <thead>
          <tr>
            <th scope="col">Asset</th>
            <th scope="col">Amount</th>
            <th scope="col">Value</th>
            <th scope="col">Share</th>
          </tr>
        </thead>
        <tbody>
          {rows.rows.map(({ holding, value, share }) => (
            <tr key={holding.symbol}>
              <th scope="row">{holding.name ?? holding.symbol}</th>
              <td>{holding.amount}</td>
              <td>
                {value !== null ? formatCurrency(value, currency) : "—"}
              </td>
              <td>
                {share !== null ? (
                  formatPercent(share)
                ) : (
                  <span title="Price unavailable or portfolio has no value">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
