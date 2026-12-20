"use client";

import { useEffect, useState } from "react";
import { useWallet } from "@/hooks/useWallet";
import { networkLabel, type StellarNetwork } from "@/lib/stellarAddress";

export interface ReceiveAddressState {
  /** The active Stellar public key, or null when no wallet is connected. */
  address: string | null;
  /** Human-readable network name derived from the wallet. */
  network: StellarNetwork;
  /** True while the wallet connection is being restored from storage. */
  loading: boolean;
}

/**
 * Derives the receive-screen state from the active wallet.
 *
 * Re-renders whenever the wallet connects, disconnects, or switches accounts
 * because it consumes `useWallet` directly. The `network` field is set to
 * "Unknown" for Albedo (which does not expose a network) and when no wallet
 * is connected.
 */
export function useReceiveAddress(): ReceiveAddressState {
  const { publicKey, connected, connecting, walletType } = useWallet();

  // Freighter exposes the active network via its browser-extension API.
  // We read it once after a wallet connects and again when the publicKey
  // changes (the user may have switched accounts or networks in the extension
  // between renders).
  const [network, setNetwork] = useState<StellarNetwork>("Unknown");

  useEffect(() => {
    if (!connected || walletType !== "freighter") {
      setNetwork("Unknown");
      return;
    }

    let cancelled = false;

    async function readNetwork() {
      try {
        const { getNetworkDetails } = await import("@stellar/freighter-api");
        const details = (await getNetworkDetails()) as { network?: string } | null;
        if (!cancelled) setNetwork(networkLabel(details?.network));
      } catch {
        if (!cancelled) setNetwork("Unknown");
      }
    }

    void readNetwork();
    return () => { cancelled = true; };
  }, [connected, walletType, publicKey]);

  return {
    address: connected ? publicKey : null,
    network,
    loading: connecting,
  };
}
