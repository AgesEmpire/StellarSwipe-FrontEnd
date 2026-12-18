/**
 * Stellar address helpers for the receive screen (#1271).
 *
 * Stellar public keys are always 56-character base32 strings starting with
 * "G". This module validates them and derives the network label that should
 * be shown alongside an address.
 */

export type StellarNetwork = "Mainnet" | "Testnet" | "Futurenet" | "Unknown";

/** Stellar G… public key — 56 chars, base32 alphabet (A-Z, 2-7). */
const STELLAR_KEY_RE = /^G[A-Z2-7]{55}$/;

/**
 * Returns true when `address` looks like a valid Stellar public key.
 * This is a format check only — it does not hit the network.
 */
export function isValidStellarAddress(address: string): boolean {
  return STELLAR_KEY_RE.test(address);
}

/**
 * Maps the network string reported by a connected wallet to a human-readable
 * label shown on the receive screen. Comparison is case-insensitive.
 *
 * Known values from Freighter: "PUBLIC", "TESTNET", "FUTURENET".
 * Albedo doesn't expose a network; pass null to get "Unknown".
 */
export function networkLabel(network: string | null | undefined): StellarNetwork {
  const n = (network ?? "").trim().toUpperCase();
  if (n === "PUBLIC" || n === "MAINNET") return "Mainnet";
  if (n === "TESTNET") return "Testnet";
  if (n === "FUTURENET") return "Futurenet";
  return "Unknown";
}

/**
 * Returns the Stellar Expert base URL for the given network so callers can
 * build explorer links without hard-coding URLs.
 */
export function explorerBaseUrl(network: StellarNetwork): string {
  if (network === "Testnet") return "https://stellar.expert/explorer/testnet";
  if (network === "Futurenet")
    return "https://stellar.expert/explorer/futurenet";
  return "https://stellar.expert/explorer/public";
}
