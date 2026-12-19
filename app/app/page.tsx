"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { SignalFeedServer } from "@/components/signal/SignalFeedServer";
import { SignalCardSkeleton } from "@/components/SignalCardSkeleton";
import { TransactionHistory } from "@/components/history/TransactionHistory";

function SignalFeedSkeleton() {
  return (
    <div
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6 space-y-4"
      role="status"
      aria-label="Loading signal feed"
    >
      <span className="sr-only">Loading signal feed…</span>
      {Array.from({ length: 3 }).map((_, i) => (
        <SignalCardSkeleton key={i} />
      ))}
    </div>
  );
}

function NetworkMismatchWarning({
  assetNetwork,
  walletNetwork,
  onSwitch,
  onCancel,
}: {
  assetNetwork: string;
  walletNetwork: string;
  onSwitch: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 text-sm text-amber-100"
    >
      <p className="font-medium">
        Network mismatch: this asset is on {assetNetwork}, but your wallet is
        connected to {walletNetwork}.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onSwitch}
          className="rounded-lg bg-amber-400 px-3 py-1.5 font-medium text-slate-950 hover:bg-amber-300"
        >
          Switch to {assetNetwork}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-white/20 px-3 py-1.5 text-amber-100 hover:bg-white/10"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

export default function AppPage() {
  const [assetNetwork, setAssetNetwork] = useState<string | null>(null);
  const [walletNetwork, setWalletNetwork] = useState<string | null>(null);
  const [dismissedMismatch, setDismissedMismatch] = useState(false);

  const isMismatch = useMemo(
    () =>
      Boolean(
        assetNetwork &&
          walletNetwork &&
          assetNetwork.toLowerCase() !== walletNetwork.toLowerCase()
      ),
    [assetNetwork, walletNetwork]
  );

  const handleSwitchNetwork = useCallback(() => {
    if (!assetNetwork) return;
    const eth = (window as unknown as { ethereum?: { request?: (args: { method: string; params?: unknown[] }) => Promise<unknown> } }).ethereum;
    if (eth?.request) {
      eth
        .request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: assetNetwork }],
        })
        .then(() => setWalletNetwork(assetNetwork))
        .catch(() => {
          /* user rejected or unsupported chain */
        });
    }
  }, [assetNetwork]);

  const handleCancelMismatch = useCallback(() => {
    setDismissedMismatch(true);
  }, []);

  useEffect(() => {
    setDismissedMismatch(false);
  }, [assetNetwork, walletNetwork]);

  return (
    <AppShell>
      <div className="space-y-4">
        {isMismatch && !dismissedMismatch && assetNetwork && walletNetwork && (
          <NetworkMismatchWarning
            assetNetwork={assetNetwork}
            walletNetwork={walletNetwork}
            onSwitch={handleSwitchNetwork}
            onCancel={handleCancelMismatch}
          />
        )}
        <LiquidityManager />
        <SwapInterface
          onAssetNetworkChange={setAssetNetwork}
          onWalletNetworkChange={setWalletNetwork}
          disabled={isMismatch && !dismissedMismatch}
        />
        <Suspense fallback={<SignalFeedSkeleton />}>
          <SignalFeedServer />
        </Suspense>
      </div>
      <section className="mt-6" aria-label="Transaction history">
        <TransactionHistory />
      </section>
    </AppShell>
  );
}
