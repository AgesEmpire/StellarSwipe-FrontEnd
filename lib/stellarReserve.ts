export const STELLAR_BASE_RESERVE_XLM = 0.5;
export const STELLAR_MINIMUM_ACCOUNT_RESERVE_XLM =
  STELLAR_BASE_RESERVE_XLM * 2;
export const STELLAR_TRANSACTION_FEE_XLM = 0.00001;
const STROOPS_PER_XLM = 10_000_000;

export function estimatePostSwapXlmBalance({
  currentBalance,
  fromAmount,
  fromSymbol,
  toAmount,
  toSymbol,
}: {
  currentBalance: number;
  fromAmount: number;
  fromSymbol: string;
  toAmount: number;
  toSymbol: string;
}): number {
  const xlmSpent = fromSymbol === "XLM" ? fromAmount : 0;
  const xlmReceived = toSymbol === "XLM" ? toAmount : 0;

  const postSwapStroops =
    Math.round(currentBalance * STROOPS_PER_XLM) -
    Math.round(xlmSpent * STROOPS_PER_XLM) +
    Math.round(xlmReceived * STROOPS_PER_XLM) -
    Math.round(STELLAR_TRANSACTION_FEE_XLM * STROOPS_PER_XLM);

  return postSwapStroops / STROOPS_PER_XLM;
}
