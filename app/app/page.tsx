"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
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

type AssetActivity = {
  id: string;
  asset: string;
  type: string;
  amount: string;
  timestamp: string;
};

function AssetActivityDrawer({
  asset,
  onClose,
}: {
  asset: string;
  onClose: () => void;
}) {
  const [activity, setActivity] = useState<AssetActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/trades?asset=${encodeURIComponent(asset)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        const items: AssetActivity[] = Array.isArray(data)
          ? data
          : Array.isArray(data?.trades)
            ? data.trades
            : [];
        setActivity(
          items.filter(
            (item) =>
              typeof item?.asset === "string" &&
              item.asset.toLowerCase() === asset.toLowerCase()
          )
        );
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load activity");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [asset]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${asset} activity`}
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col border-l border-white/10 bg-slate-950 p-4 shadow-2xl"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-white">{asset} activity</h2>
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          className="rounded-lg border border-white/20 px-2 py-1 text-sm text-slate-200 hover:bg-white/10"
        >
          Close
        </button>
      </div>
      <div className="mt-4 flex-1 overflow-y-auto">
        {loading && (
          <p role="status" className="text-sm text-slate-400">
            Loading activity…
          </p>
        )}
        {!loading && error && (
          <p role="alert" className="text-sm text-red-300">
            {error}
          </p>
        )}
        {!loading && !error && activity.length === 0 && (
          <p className="text-sm text-slate-400">No activity for {asset}.</p>
        )}
        {!loading && !error && activity.length > 0 && (
          <ul className="space-y-2">
            {activity.map((item) => (
              <li
                key={item.id}
                className="rounded-xl border border-white/10 bg-slate-900/60 p-3 text-sm text-slate-200"
              >
                <div className="flex justify-between">
                  <span className="font-medium">{item.type}</span>
                  <span>{item.amount}</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">{item.timestamp}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function AppPage() {
  const [assetNetwork, setAssetNetwork] = useState<string | null>(null);
  const [walletNetwork, setWalletNetwork] = useState<string | null>(null);
  const [dismissedMismatch, setDismissedMismatch] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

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

  const openAssetActivity = useCallback(
    (asset: string, trigger: HTMLButtonElement | null) => {
      triggerRef.current = trigger;
      setSelectedAsset(asset);
    },
    []
  );

  const closeAssetActivity = useCallback(() => {
    setSelectedAsset(null);
    triggerRef.current?.focus();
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
      {selectedAsset && (
        <AssetActivityDrawer asset={selectedAsset} onClose={closeAssetActivity} />
      )}
    </AppShell>
  );
}
