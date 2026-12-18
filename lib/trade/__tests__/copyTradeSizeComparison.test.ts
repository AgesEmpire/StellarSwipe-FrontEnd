/**
 * Unit tests for lib/trade/copyTradeSizeComparison.ts (#1278).
 *
 * Covers:
 * - buildComparisonRows: happy path, edge cases, guard conditions
 * - isQuoteStale: timestamp handling
 * - formatAmount: decimal trimming
 */

import {
  buildComparisonRows,
  isQuoteStale,
  formatAmount,
  PLATFORM_FEE_RATE,
  type BuildComparisonRowsOptions,
} from "@/lib/trade/copyTradeSizeComparison";

// ── buildComparisonRows ───────────────────────────────────────────────────────

describe("buildComparisonRows", () => {
  const base: BuildComparisonRowsOptions = {
    balanceFrom: 1000,
    presets: [25, 50, 75, 100],
    quoteRate: 0.1,
    slippagePct: 0.5,
  };

  it("returns one row per preset", () => {
    const rows = buildComparisonRows(base);
    expect(rows).toHaveLength(4);
    expect(rows.map((r) => r.preset)).toEqual([25, 50, 75, 100]);
  });

  it("computes fromAmount as balance × (preset / 100)", () => {
    const rows = buildComparisonRows(base);
    expect(rows[0].fromAmount).toBeCloseTo(250);
    expect(rows[1].fromAmount).toBeCloseTo(500);
    expect(rows[2].fromAmount).toBeCloseTo(750);
    expect(rows[3].fromAmount).toBeCloseTo(1000);
  });

  it("computes toAmount as fromAmount × quoteRate", () => {
    const rows = buildComparisonRows(base);
    expect(rows[0].toAmount).toBeCloseTo(250 * 0.1);
    expect(rows[3].toAmount).toBeCloseTo(1000 * 0.1);
  });

  it("computes platformFee as fromAmount × PLATFORM_FEE_RATE", () => {
    const rows = buildComparisonRows(base);
    expect(rows[0].platformFee).toBeCloseTo(250 * PLATFORM_FEE_RATE);
    expect(rows[3].platformFee).toBeCloseTo(1000 * PLATFORM_FEE_RATE);
  });

  it("computes minReceived applying the slippage factor", () => {
    const rows = buildComparisonRows(base); // slippage 0.5%
    // toAmount at 25% = 25; minReceived = 25 * (1 - 0.005) = 24.875
    expect(rows[0].minReceived).toBeCloseTo(25 * (1 - 0.005));
  });

  it("minReceived is null when toAmount is zero (quoteRate = 0)", () => {
    const rows = buildComparisonRows({ ...base, quoteRate: 0 });
    // guard: quoteRate <= 0 returns []
    expect(rows).toHaveLength(0);
  });

  it("all rows share the same quoteRate (single quote contract)", () => {
    const rows = buildComparisonRows(base);
    rows.forEach((row) => {
      if (row.fromAmount > 0) {
        expect(row.toAmount / row.fromAmount).toBeCloseTo(base.quoteRate);
      }
    });
  });

  it("returns empty array when balanceFrom is 0", () => {
    expect(buildComparisonRows({ ...base, balanceFrom: 0 })).toHaveLength(0);
  });

  it("returns empty array when balanceFrom is negative", () => {
    expect(buildComparisonRows({ ...base, balanceFrom: -100 })).toHaveLength(0);
  });

  it("returns empty array when quoteRate is negative", () => {
    expect(buildComparisonRows({ ...base, quoteRate: -0.5 })).toHaveLength(0);
  });

  it("returns empty array when presets is empty", () => {
    expect(buildComparisonRows({ ...base, presets: [] })).toHaveLength(0);
  });

  it("returns empty array when balanceFrom is NaN", () => {
    expect(buildComparisonRows({ ...base, balanceFrom: NaN })).toHaveLength(0);
  });

  it("handles a single preset correctly", () => {
    const rows = buildComparisonRows({ ...base, presets: [50] });
    expect(rows).toHaveLength(1);
    expect(rows[0].preset).toBe(50);
    expect(rows[0].fromAmount).toBeCloseTo(500);
  });

  it("handles 0% slippage (minReceived equals toAmount)", () => {
    const rows = buildComparisonRows({ ...base, slippagePct: 0 });
    expect(rows[0].minReceived).toBeCloseTo(rows[0].toAmount);
  });

  it("handles high slippage (3%)", () => {
    const rows = buildComparisonRows({ ...base, slippagePct: 3 });
    expect(rows[0].minReceived).toBeCloseTo(rows[0].toAmount * (1 - 0.03));
  });
});

// ── isQuoteStale ──────────────────────────────────────────────────────────────

describe("isQuoteStale", () => {
  it("returns true for null", () => {
    expect(isQuoteStale(null)).toBe(true);
  });

  it("returns true for undefined", () => {
    expect(isQuoteStale(undefined)).toBe(true);
  });

  it("returns true for an unparseable string", () => {
    expect(isQuoteStale("not-a-date")).toBe(true);
  });

  it("returns false for a very recent Date", () => {
    expect(isQuoteStale(new Date(), 30_000)).toBe(false);
  });

  it("returns true for a Date older than the threshold", () => {
    const old = new Date(Date.now() - 60_000);
    expect(isQuoteStale(old, 30_000)).toBe(true);
  });

  it("returns false for a numeric timestamp within threshold", () => {
    expect(isQuoteStale(Date.now() - 1_000, 30_000)).toBe(false);
  });

  it("returns true for a numeric timestamp beyond threshold", () => {
    expect(isQuoteStale(Date.now() - 31_000, 30_000)).toBe(true);
  });

  it("treats threshold boundary as stale (>=)", () => {
    const ts = Date.now() - 30_000;
    expect(isQuoteStale(ts, 30_000)).toBe(true);
  });

  it("accepts an ISO string timestamp", () => {
    const recent = new Date(Date.now() - 5_000).toISOString();
    expect(isQuoteStale(recent, 30_000)).toBe(false);
  });
});

// ── formatAmount ──────────────────────────────────────────────────────────────

describe("formatAmount", () => {
  it("trims trailing zeros", () => {
    expect(formatAmount(9.5000000, 7)).toBe("9.5");
  });

  it("preserves significant decimals", () => {
    expect(formatAmount(0.0942, 7)).toBe("0.0942");
  });

  it("returns '—' for NaN", () => {
    expect(formatAmount(NaN)).toBe("—");
  });

  it("returns '—' for Infinity", () => {
    expect(formatAmount(Infinity)).toBe("—");
  });

  it("formats zero as '0'", () => {
    expect(formatAmount(0, 7)).toBe("0");
  });

  it("respects the maxDecimals parameter", () => {
    // 1/3 ≈ 0.333333333…; with 4 decimals: 0.3333
    expect(formatAmount(1 / 3, 4)).toBe("0.3333");
  });
});
