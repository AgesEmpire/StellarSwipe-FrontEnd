import {
  estimatePostSwapXlmBalance,
  STELLAR_MINIMUM_ACCOUNT_RESERVE_XLM,
  STELLAR_TRANSACTION_FEE_XLM,
} from "@/lib/stellarReserve";

describe("Stellar swap reserve estimates", () => {
  it("uses two base reserves as the minimum account balance", () => {
    expect(STELLAR_MINIMUM_ACCOUNT_RESERVE_XLM).toBe(1);
  });

  it("deducts the XLM input and transaction fee", () => {
    expect(
      estimatePostSwapXlmBalance({
        currentBalance: 10,
        fromAmount: 9,
        fromSymbol: "XLM",
        toAmount: 0.846,
        toSymbol: "USDC",
      }),
    ).toBeCloseTo(1 - STELLAR_TRANSACTION_FEE_XLM);
  });

  it("preserves an account that lands exactly on the reserve threshold", () => {
    expect(
      estimatePostSwapXlmBalance({
        currentBalance: 10,
        fromAmount: 8.99999,
        fromSymbol: "XLM",
        toAmount: 0.846,
        toSymbol: "USDC",
      }),
    ).toBe(STELLAR_MINIMUM_ACCOUNT_RESERVE_XLM);
  });

  it("adds received XLM and deducts the network fee", () => {
    expect(
      estimatePostSwapXlmBalance({
        currentBalance: 10,
        fromAmount: 1,
        fromSymbol: "USDC",
        toAmount: 2,
        toSymbol: "XLM",
      }),
    ).toBeCloseTo(12 - STELLAR_TRANSACTION_FEE_XLM);
  });
});
