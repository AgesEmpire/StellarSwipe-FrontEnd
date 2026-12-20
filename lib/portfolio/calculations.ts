export interface HoldingLike {
  symbol?: string;
  amount?: number;
  value?: number;
  price?: number | null;
  currentPrice?: number | null;
}

export interface HoldingShare {
  symbol?: string;
  value: number | null;
  sharePercent: number | null;
  shareLabel: string;
}

function resolveHoldingValue(holding: HoldingLike): number | null {
  if (typeof holding.value === "number" && Number.isFinite(holding.value)) {
    return holding.value;
  }

  const price = holding.price ?? holding.currentPrice;
  if (
    typeof price === "number" &&
    Number.isFinite(price) &&
    typeof holding.amount === "number" &&
    Number.isFinite(holding.amount)
  ) {
    return holding.amount * price;
  }

  return null;
}

/**
 * Computes each holding's share of the total portfolio value.
 *
 * - Holdings with unknown prices (no resolvable value) get a null share and
 *   an "—" label instead of a misleading percentage.
 * - Zero-value portfolios return 0% shares rather than NaN/Infinity.
 * - Percentages are rounded to one decimal place and reconciled against the
 *   displayed total so they sum to 100% within rounding.
 */
export function calculateHoldingShares(
  holdings: HoldingLike[],
): { total: number; shares: HoldingShare[] } {
  const values = holdings.map(resolveHoldingValue);
  const total = values.reduce<number>(
    (sum, value) => sum + (value ?? 0),
    0,
  );

  if (!Number.isFinite(total) || total <= 0) {
    return {
      total: Number.isFinite(total) ? total : 0,
      shares: holdings.map((holding, index) => ({
        symbol: holding.symbol,
        value: values[index],
        sharePercent: values[index] === null ? null : 0,
        shareLabel: values[index] === null ? "—" : "0.0%",
      })),
    };
  }

  const rawPercents = values.map((value) =>
    value === null ? null : (value / total) * 100,
  );

  const rounded = rawPercents.map((percent) =>
    percent === null ? null : Math.round(percent * 10) / 10,
  );

  // Reconcile rounding drift so known shares sum to 100.0%.
  const knownIndices = rounded
    .map((percent, index) => (percent === null ? -1 : index))
    .filter((index) => index !== -1);

  if (knownIndices.length > 0) {
    const sum = knownIndices.reduce(
      (acc, index) => acc + (rounded[index] as number),
      0,
    );
    const drift = Math.round((100 - sum) * 10) / 10;

    if (drift !== 0) {
      // Apply the drift to the largest known share to keep values sensible.
      let largestIndex = knownIndices[0];
      for (const index of knownIndices) {
        if ((rounded[index] as number) > (rounded[largestIndex] as number)) {
          largestIndex = index;
        }
      }
      rounded[largestIndex] =
        Math.round(((rounded[largestIndex] as number) + drift) * 10) / 10;
    }
  }

  return {
    total,
    shares: holdings.map((holding, index) => {
      const percent = rounded[index];
      return {
        symbol: holding.symbol,
        value: values[index],
        sharePercent: percent,
        shareLabel: percent === null ? "—" : `${percent.toFixed(1)}%`,
      };
    }),
  };
}
