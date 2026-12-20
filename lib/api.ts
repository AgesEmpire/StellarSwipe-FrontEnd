/**
 * Typed API client for StellarSwipe backend endpoints.
 *
 * Types are generated from openapi.yaml — run `npm run api:generate` to
 * regenerate after the spec changes. Import request/response shapes from
 * `@/lib/api-types.generated` rather than defining them here.
 */

import type {
  SignalFeedPage,
  GetSignalsParams,
  SubscriptionsResponse,
  GetSubscriptionsParams,
} from "./api-types.generated";
import type { SignalRevisionField } from "./signalRevisions";
import { toast } from "./toast";

export class NetworkError extends Error {
  constructor() {
    super("Network error — check your connection and try again.");
    this.name = "NetworkError";
  }
}

export class ServerError extends Error {
  constructor(public status: number) {
    super(`Server error (${status}) — please try again later.`);
    this.name = "ServerError";
  }
}

export interface SignalStats {
  entryPrice: number;
  targetPrice: number;
  stopLoss: number;
  riskReward: string;
}

export interface Signal {
  id: string;
  asset: string;
  action: "BUY" | "SELL";
  confidence: number;
  timestamp: string;
  rationale?: string;
  stats?: SignalStats;
  providerId?: string;
  providerName?: string;
  /** ISO timestamp of the last revision/update to this signal */
  lastUpdated?: string;
  /** Whether this signal has been updated since initial publication */
  hasRevision?: boolean;
  /** 1-based revision number of the content above; absent when unknown */
  revision?: number;
  /** Fields that changed in this revision compared to the previous one */
  changedFields?: SignalRevisionField[];
}

export interface LiquidityToken {
  /** Token symbol, e.g. "XLM" */
  symbol: string;
  /** Optional URL for the token logo */
  logoUrl?: string;
}

export interface LiquidityPosition {
  /** Unique identifier for the LP position */
  id: string;
  /** Pool identifier the position belongs to */
  poolId: string;
  /** Token pair for the pool */
  tokenA: LiquidityToken;
  tokenB: LiquidityToken;
  /** Amount of tokenA deposited by the user */
  depositedA: number;
  /** Amount of tokenB deposited by the user */
  depositedB: number;
  /** Current total USD value of the position */
  currentValueUsd: number;
  /** Unclaimed fees accrued to the position, in USD */
  unclaimedFeesUsd: number;
  /** Optional share of the pool held by the position, as a percentage */
  poolShare?: number;
}

export interface LiquidityPositionsResponse {
  positions: LiquidityPosition[];
}

async function apiFetch<T>(url: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    const fetchUrl = url.startsWith("/") ? `http://localhost${url}` : url;
    res = await fetch(fetchUrl, { signal });
  } catch (error) {
    // A caller-initiated abort (e.g. the owning route/component was torn
    // down) is not a network failure — rethrow as-is so it's ignored
    // upstream (React Query treats a cancelled queryFn as a no-op) instead
    // of surfacing as a user-facing NetworkError.
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    const networkError = new NetworkError();
    toast.error(networkError.message);
    throw networkError;
  }
  if (!res.ok) {
    const serverError = new ServerError(res.status);
    toast.error(serverError.message);
    throw serverError;
  }
  return res.json() as Promise<T>;
}

/**
 * Fetch a paginated page of signals from `/api/signals`.
 *
 * @param params - Optional `page` (default 1) and `pageSize` (default 10).
 * @returns A {@link SignalFeedPage} with items and pagination metadata.
 *
 * @example
 * const feed = await fetchSignals({ page: 2, pageSize: 20 });
 * console.log(feed.items, feed.hasMore);
 */
export async function fetchSignals(
  params: GetSignalsParams & { signal?: AbortSignal } = {}
): Promise<SignalFeedPage> {
  const qs = new URLSearchParams();
  if (params.page !== undefined) qs.set("page", String(params.page));
  if (params.pageSize !== undefined)
    qs.set("pageSize", String(params.pageSize));
  if (params.action !== undefined) qs.set("action", params.action);
  const query = qs.toString();
  return apiFetch<SignalFeedPage>(
    `/api/signals${query ? `?${query}` : ""}`,
    params.signal
  );
}

/**
 * Fetch subscriptions from `/api/subscriptions`, optionally filtering by
 * `status`.
 *
 * @param params - Optional `status` filter (e.g. `"active"`).
 * @returns A {@link SubscriptionsResponse} containing the subscription array.
 *
 * @example
 * const { subscriptions } = await fetchSubscriptions({ status: "active" });
 */
export async function fetchSubscriptions(
  params: GetSubscriptionsParams & { signal?: AbortSignal } = {}
): Promise<SubscriptionsResponse> {
  const qs = new URLSearchParams();
  if (params.status !== undefined) qs.set("status", params.status);
  const query = qs.toString();
  return apiFetch<SubscriptionsResponse>(
    `/api/subscriptions${query ? `?${query}` : ""}`,
    params.signal
  );
}

/**
 * Fetch active liquidity positions for a wallet address from
 * `/api/liquidity/positions`.
 *
 * @param address - The connected wallet address.
 * @param signal - Optional AbortSignal to cancel the request.
 * @returns A {@link LiquidityPositionsResponse} containing the user's
 *   active LP positions (token pair, deposited amounts, current value and
 *   unclaimed fees).
 *
 * @example
 * const { positions } = await fetchLiquidityPositions(walletAddress);
 */
export async function fetchLiquidityPositions(
  address: string,
  signal?: AbortSignal
): Promise<LiquidityPositionsResponse> {
  const qs = new URLSearchParams();
  qs.set("address", address);
  return apiFetch<LiquidityPositionsResponse>(
    `/api/liquidity/positions?${qs.toString()}`,
    signal
  );
}
