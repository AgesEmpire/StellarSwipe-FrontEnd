import { StrKey } from "@stellar/stellar-sdk";
import type { StellarNetwork } from "@/lib/stellarAddress";

const HORIZON: Record<Exclude<StellarNetwork, "Unknown">, string> = {
  Mainnet: "https://horizon.stellar.org",
  Testnet: "https://horizon-testnet.stellar.org",
  Futurenet: "https://horizon-futurenet.stellar.org",
};

interface WalletAssetBalance {
  identifier: string;
  code: string;
  amount: string;
}

export async function loadWalletBalances(
  address: string,
  network: StellarNetwork,
  signal?: AbortSignal,
) {
  if (network === "Unknown" || !StrKey.isValidEd25519PublicKey(address)) {
    throw new Error("Wallet address or network unavailable");
  }

  const response = await fetch(`${HORIZON[network]}/accounts/${address}`, { signal });
  if (!response.ok) throw new Error("Wallet balances unavailable");
  const payload: { balances?: unknown } = await response.json();
  if (!Array.isArray(payload?.balances)) throw new Error("Invalid balance response");

  let native: string | undefined;
  const other: WalletAssetBalance[] = [];
  for (const item of payload.balances) {
    if (typeof item?.balance !== "string" || !/^\d+(?:\.\d{1,7})?$/.test(item.balance)) continue;

    if (item.asset_type === "native") native = item.balance;
    else if (
      typeof item.asset_code === "string" && /^[a-z0-9]{1,12}$/i.test(item.asset_code) &&
      typeof item.asset_issuer === "string" && StrKey.isValidEd25519PublicKey(item.asset_issuer)
    ) {
      other.push({ identifier: item.asset_issuer, code: item.asset_code, amount: item.balance });
    } else if (item.asset_type === "liquidity_pool_shares" && typeof item.liquidity_pool_id === "string") {
      other.push({ identifier: item.liquidity_pool_id, code: "Pool shares", amount: item.balance });
    }
  }

  if (native === undefined) throw new Error("Native wallet balance unavailable");
  return { native, other };
}
