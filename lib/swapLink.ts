/**
 * Shareable swap link helpers (#1212).
 *
 * Builds and parses a URL that pre-fills the swap modal with a from/to asset
 * pair and an optional amount, e.g.
 * `/app?swapFrom=XLM&swapTo=USDC&swapAmount=100`.
 */

export interface SwapLinkParams {
  from?: string | null;
  to?: string | null;
  amount?: string | null;
}

const PARAM_FROM = "swapFrom";
const PARAM_TO = "swapTo";
const PARAM_AMOUNT = "swapAmount";

/** Builds a shareable swap URL from a base path/origin and swap params. */
export function buildSwapLink(base: string, params: SwapLinkParams): string {
  const url = new URL(base, base.startsWith("http") ? undefined : "http://placeholder.local");
  if (params.from) url.searchParams.set(PARAM_FROM, params.from.toUpperCase());
  if (params.to) url.searchParams.set(PARAM_TO, params.to.toUpperCase());
  if (params.amount && Number(params.amount) > 0) {
    url.searchParams.set(PARAM_AMOUNT, params.amount);
  }
  return base.startsWith("http")
    ? url.toString()
    : `${url.pathname}${url.search}`;
}

/** Parses swap params from a URLSearchParams instance (e.g. from useSearchParams). */
export function parseSwapLink(
  searchParams: URLSearchParams | Record<string, string | string[] | undefined>
): SwapLinkParams {
  const get = (key: string): string | null => {
    if (searchParams instanceof URLSearchParams) {
      return searchParams.get(key);
    }
    const value = searchParams[key];
    return Array.isArray(value) ? value[0] ?? null : value ?? null;
  };

  const from = get(PARAM_FROM);
  const to = get(PARAM_TO);
  const amountRaw = get(PARAM_AMOUNT);
  const amount =
    amountRaw && Number.isFinite(Number(amountRaw)) && Number(amountRaw) > 0
      ? amountRaw
      : null;

  return {
    from: from ? from.toUpperCase() : null,
    to: to ? to.toUpperCase() : null,
    amount,
  };
}
