import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Persists per-wallet visibility preferences for portfolio assets.
 *
 * Hidden assets are removed from the portfolio summary and allocation chart
 * but remain on-chain — no trustlines are altered.
 *
 * The store is keyed by wallet public key so each connected wallet has its own
 * hidden-asset list. When no wallet is connected the guest key "" is used.
 */

interface PerWalletHidden {
  /** Map from wallet public key to the set of hidden asset symbols. */
  hiddenByWallet: Record<string, string[]>;
}

interface PortfolioVisibilityActions {
  /** Hide an asset for the given wallet. Idempotent. */
  hideAsset: (walletKey: string, symbol: string) => void;
  /** Restore a hidden asset for the given wallet. */
  showAsset: (walletKey: string, symbol: string) => void;
  /** Return the list of hidden symbols for a wallet. */
  hiddenSymbols: (walletKey: string) => string[];
  /** Clear all hidden-asset preferences for a wallet (e.g. on disconnect). */
  clearHidden: (walletKey: string) => void;
}

export type PortfolioVisibilityState = PerWalletHidden & PortfolioVisibilityActions;

export const usePortfolioVisibilityStore = create<PortfolioVisibilityState>()(
  persist(
    (set, get) => ({
      hiddenByWallet: {},

      hideAsset: (walletKey, symbol) => {
        const existing = get().hiddenByWallet[walletKey] ?? [];
        if (existing.includes(symbol)) return;
        set((state) => ({
          hiddenByWallet: {
            ...state.hiddenByWallet,
            [walletKey]: [...existing, symbol],
          },
        }));
      },

      showAsset: (walletKey, symbol) => {
        const existing = get().hiddenByWallet[walletKey] ?? [];
        set((state) => ({
          hiddenByWallet: {
            ...state.hiddenByWallet,
            [walletKey]: existing.filter((s) => s !== symbol),
          },
        }));
      },

      hiddenSymbols: (walletKey) => {
        return get().hiddenByWallet[walletKey] ?? [];
      },

      clearHidden: (walletKey) => {
        set((state) => {
          const next = { ...state.hiddenByWallet };
          delete next[walletKey];
          return { hiddenByWallet: next };
        });
      },
    }),
    { name: "portfolio-visibility-store" }
  )
);
