/**
 * Referral link generation and tracking helpers for #1202.
 *
 * A referral link encodes the referrer's wallet address directly as the
 * `ref` query parameter so it pre-fills on the swap page and can be
 * forwarded to the swap contract call as the referral attribution.
 */

export const REFERRAL_PARAM = "ref";
export const REFERRAL_STORAGE_KEY = "stellarswipe.referralCode";

/** Builds a referral link that encodes the referrer's wallet address. */
export function generateReferralLink(
  baseUrl: string,
  walletAddress: string
): string {
  try {
    const url = new URL(baseUrl);
    url.searchParams.set(REFERRAL_PARAM, walletAddress);
    return url.toString();
  } catch {
    const separator = baseUrl.includes("?") ? "&" : "?";
    return `${baseUrl}${separator}${REFERRAL_PARAM}=${encodeURIComponent(walletAddress)}`;
  }
}

/**
 * Reads the `ref` query parameter from a URLSearchParams-like object and
 * persists it to localStorage so it survives navigation to the swap page,
 * where it is later attached to the swap contract call.
 */
export function captureReferralParam(
  searchParams: Pick<URLSearchParams, "get">
): string | null {
  const ref = searchParams.get(REFERRAL_PARAM);
  if (!ref) return null;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(REFERRAL_STORAGE_KEY, ref);
    } catch {
      // Ignore storage failures (private browsing, quota, etc.)
    }
  }
  return ref;
}

/** Returns the previously-captured referral code, if any. */
export function getStoredReferralCode(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(REFERRAL_STORAGE_KEY);
  } catch {
    return null;
  }
}

export interface ReferralDashboardStats {
  totalVolumeUsd: number;
  referredSwapCount: number;
  earnedFeesUsd: number;
}

export interface ReferredSwapRecord {
  volumeUsd: number;
  feeUsd: number;
}

/** Aggregates dashboard totals from the referred-swap records. */
export function computeReferralDashboardStats(
  swaps: ReadonlyArray<ReferredSwapRecord>
): ReferralDashboardStats {
  return swaps.reduce(
    (acc, swap) => ({
      totalVolumeUsd: acc.totalVolumeUsd + (swap.volumeUsd || 0),
      referredSwapCount: acc.referredSwapCount + 1,
      earnedFeesUsd: acc.earnedFeesUsd + (swap.feeUsd || 0),
    }),
    { totalVolumeUsd: 0, referredSwapCount: 0, earnedFeesUsd: 0 }
  );
}
