/**
 * @jest-environment jsdom
 */

import {
  TRADE_DRAFT_STORAGE_KEY,
  clearTradeDraft,
  describeTradeDraft,
  isQuoteExpired,
  loadTradeDraft,
  parseTradeDraft,
  saveTradeDraft,
  type TradeDraft,
} from "@/lib/tradeDraft";

const now = 1_700_000_000_000;

function makeDraft(overrides: Partial<TradeDraft> = {}): TradeDraft {
  return {
    version: 1,
    orderType: "LIMIT",
    amount: "100",
    limitPrice: "0.4821",
    stopLoss: 10,
    positionLimit: false,
    marketPrice: 0.4821,
    quoteUpdatedAt: now,
    savedAt: now,
    ...overrides,
  };
}

describe("tradeDraft – validation", () => {
  it("accepts a valid draft", () => {
    expect(parseTradeDraft(makeDraft())).toEqual(makeDraft());
  });

  it("rejects wrong versions and order types", () => {
    expect(parseTradeDraft({ ...makeDraft(), version: 2 })).toBeNull();
    expect(parseTradeDraft({ ...makeDraft(), orderType: "STOP" })).toBeNull();
  });

  it("rejects invalid numeric fields and long values", () => {
    expect(parseTradeDraft({ ...makeDraft(), amount: "abc" })).toBeNull();
    expect(parseTradeDraft({ ...makeDraft(), asset: 1, amount: "1".repeat(33) })).toBeNull();
    expect(parseTradeDraft({ ...makeDraft(), marketPrice: -1 })).toBeNull();
    expect(parseTradeDraft({ ...makeDraft(), quoteUpdatedAt: 0 })).toBeNull();
  });

  it("rejects drafts with no trade input", () => {
    expect(parseTradeDraft(makeDraft({ amount: "", limitPrice: "" }))).toBeNull();
  });

  it("clamps stop-loss into range and drops unknown fields", () => {
    const parsed = parseTradeDraft({
      ...makeDraft(),
      stopLoss: 999,
      walletAddress: "GABC123",
    });
    expect(parsed?.stopLoss).toBe(50);
    expect(parsed).not.toHaveProperty("walletAddress");
  });
});

describe("tradeDraft – safe summary", () => {
  it("describes a limit draft without sensitive data", () => {
    expect(describeTradeDraft(makeDraft(), now + 5 * 60_000)).toBe(
      "Limit order for 100 XLM at 0.4821 USDC · saved 5 min ago"
    );
  });

  it("does not echo arbitrary non-numeric input", () => {
    const summary = describeTradeDraft(
      makeDraft({ amount: "<script>alert(1)</script>", limitPrice: "1" }),
      now
    );
    expect(summary).not.toContain("script");
    expect(summary).toContain("Limit order");
  });

  it("handles market order drafts", () => {
    expect(
      describeTradeDraft(
        makeDraft({ orderType: "MARKET", limitPrice: "" }),
        now + 2 * 60 * 60 * 1000
      )
    ).toBe("Market order for 100 XLM · saved 2 hr ago");
  });
});

describe("tradeDraft – quote expiry", () => {
  it("treats a fresh quote as valid and an old quote as expired", () => {
    expect(isQuoteExpired(now, now + 5_000)).toBe(false);
    expect(isQuoteExpired(now, now + 30_000)).toBe(true);
    expect(isQuoteExpired(Number.NaN, now)).toBe(true);
  });
});

describe("tradeDraft – storage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("saves, loads, and clears a draft", () => {
    expect(saveTradeDraft(makeDraft())).toBe(true);
    expect(loadTradeDraft(undefined, now + 1_000)).toEqual(makeDraft());
    clearTradeDraft();
    expect(localStorage.getItem(TRADE_DRAFT_STORAGE_KEY)).toBeNull();
  });

  it("removes corrupted storage data safely", () => {
    localStorage.setItem(TRADE_DRAFT_STORAGE_KEY, "{not-json");
    expect(loadTradeDraft(undefined, now)).toBeNull();
    expect(localStorage.getItem(TRADE_DRAFT_STORAGE_KEY)).toBeNull();
  });

  it("removes drafts older than the maximum age", () => {
    saveTradeDraft(makeDraft());
    expect(loadTradeDraft(undefined, now + 8 * 24 * 60 * 60 * 1000)).toBeNull();
    expect(localStorage.getItem(TRADE_DRAFT_STORAGE_KEY)).toBeNull();
  });
});
