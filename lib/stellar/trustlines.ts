import { Horizon, Asset } from "@stellar/stellar-sdk";

export type TrustlineAuthorizationState =
  | "authorized"
  | "unauthorized"
  | "authorized-to-maintain-liabilities"
  | "authorized-to-maintain-liabilities-and-receive";

export interface TrustlineRow {
  /** True for the native XLM balance, which is not an issued trustline. */
  isNative: boolean;
  /** Asset code, e.g. "XLM" for native or "USDC" for issued assets. */
  asset: string;
  /** Issuer account for issued assets; null for native XLM. */
  issuer: string | null;
  /** Authorization state for issued trustlines; null for native XLM. */
  authorization: TrustlineAuthorizationState | null;
  /** Raw Horizon authorization flags for issued trustlines; null for native XLM. */
  authorized: boolean | null;
  authorizedToMaintainLiabilities: boolean | null;
  isAuthorizedToMaintainLiabilities: boolean | null;
  balance: string;
  limit: string | null;
}

export interface TrustlineRetrievalResult {
  rows: TrustlineRow[];
  /** Explicit, user-facing error message when retrieval fails; null on success. */
  error: string | null;
}

function toAuthorizationState(
  authorized: boolean,
  authorizedToMaintainLiabilities: boolean,
  isAuthorizedToMaintainLiabilities: boolean,
): TrustlineAuthorizationState {
  if (authorized) {
    return "authorized";
  }
  if (authorizedToMaintainLiabilities || isAuthorizedToMaintainLiabilities) {
    return "authorized-to-maintain-liabilities";
  }
  return "unauthorized";
}

function toNativeRow(account: Horizon.AccountResponse): TrustlineRow {
  const nativeBalance = account.balances.find((b) => b.asset_type === "native");
  return {
    isNative: true,
    asset: "XLM",
    issuer: null,
    authorization: null,
    authorized: null,
    authorizedToMaintainLiabilities: null,
    isAuthorizedToMaintainLiabilities: null,
    balance: nativeBalance ? nativeBalance.balance : "0",
    limit: null,
  };
}

function toIssuedRow(balance: Horizon.HorizonApi.BalanceLine): TrustlineRow {
  const assetCode =
    balance.asset_type === "credit_alphanum4" ||
    balance.asset_type === "credit_alphanum12"
      ? balance.asset_code
      : balance.asset_type;
  const issuer =
    balance.asset_type === "credit_alphanum4" ||
    balance.asset_type === "credit_alphanum12"
      ? balance.asset_issuer
      : null;

  const authorized = "is_authorized" in balance ? Boolean(balance.is_authorized) : false;
  const authorizedToMaintainLiabilities =
    "is_authorized_to_maintain_liabilities" in balance
      ? Boolean(balance.is_authorized_to_maintain_liabilities)
      : false;
  const isAuthorizedToMaintainLiabilities =
    "is_authorized_to_maintain_liabilities" in balance
      ? Boolean(balance.is_authorized_to_maintain_liabilities)
      : false;

  return {
    isNative: false,
    asset: assetCode,
    issuer,
    authorization: toAuthorizationState(
      authorized,
      authorizedToMaintainLiabilities,
      isAuthorizedToMaintainLiabilities,
    ),
    authorized,
    authorizedToMaintainLiabilities,
    isAuthorizedToMaintainLiabilities,
    balance: balance.balance,
    limit: "limit" in balance ? balance.limit : null,
  };
}

/**
 * Fetch trustlines for a connected account from Horizon.
 *
 * Native XLM is returned as a distinct row (isNative: true) and issued
 * trustlines include their issuer and authorization state. Retrieval failures
 * are surfaced explicitly via the returned `error` field rather than thrown.
 */
export async function fetchTrustlines(
  publicKey: string,
  horizonUrl: string = "https://horizon.stellar.org",
): Promise<TrustlineRetrievalResult> {
  try {
    const server = new Horizon.Server(horizonUrl);
    const account = await server.loadAccount(publicKey);

    const nativeRow = toNativeRow(account);
    const issuedRows = account.balances
      .filter((b) => b.asset_type !== "native")
      .map(toIssuedRow);

    return { rows: [nativeRow, ...issuedRows], error: null };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unknown error while loading trustlines";
    return {
      rows: [],
      error: `Unable to retrieve trustlines: ${message}`,
    };
  }
}

/**
 * Build a Stellar Asset for a trustline row, or null for native XLM.
 */
export function toStellarAsset(row: TrustlineRow): Asset | null {
  if (row.isNative || !row.issuer) {
    return null;
  }
  return new Asset(row.asset, row.issuer);
}
