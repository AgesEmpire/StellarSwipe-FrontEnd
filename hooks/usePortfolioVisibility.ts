"use client";

import { useCallback } from "react";
import { useWallet } from "@/hooks/useWallet";
import { usePortfolioVisibilityStore } from "@/store/usePortfolioVisibilityStore";
import type { PortfolioAsset } from "@/store/usePortfolioStore";

/**
 * Returns visibility helpers scoped to the current wallet.
 *
 * Hiding an asset only affects the local portfolio view — no on-chain
 * trustlines are removed or modified.
 */
export function usePortfolioVisibility() {
  const { publicKey } = useWallet();
  // Fall back to the guest key when no wallet is connected
  const walletKey = publicKey ?? "";

  const store = usePortfolioVisibilityStore();

  const hidden = store.hiddenSymbols(walletKey);

  const hideAsset = useCallback(
    (symbol: string) => store.hideAsset(walletKey, symbol),
    [store, walletKey]
  );

  const showAsset = useCallback(
    (symbol: string) => store.showAsset(walletKey, symbol),
    [store, walletKey]
  );

  const isHidden = useCallback(
    (symbol: string) => hidden.includes(symbol),
    [hidden]
  );

  /** Filter a list of assets, removing any that are hidden for this wallet. */
  const filterVisible = useCallback(
    (assets: PortfolioAsset[]): PortfolioAsset[] =>
      assets.filter((a) => !hidden.includes(a.symbol)),
    [hidden]
  );

  return {
    hidden,
    hideAsset,
    showAsset,
    isHidden,
    filterVisible,
  };
}
