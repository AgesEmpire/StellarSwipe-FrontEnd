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

type BalanceUnavailableReason = "missing" | "stale" | "uninterpretable";

type AssetBalanceState =
  | { status: "loading" }
  | { status: "ready"; balance: number }
  | { status: "unavailable"; reason: BalanceUnavailableReason; detail?: string };

type PortfolioAsset = {
  symbol: string;
  name: string;
};

const PORTFOLIO_ASSETS: PortfolioAsset[] = [
  { symbol: "ETH", name: "Ethereum" },
  { symbol: "USDC", name: "USD Coin" },
  { symbol: "WBTC", name: "Wrapped Bitcoin" },
];

const UNAVAILABLE_REASON_COPY: Record<BalanceUnavailableReason, string> = {
  missing: "Balance data is missing for this asset.",
  stale: "Balance data is stale and may be out of date.",
  uninterpretable: "Balance data could not be interpreted.",
};

function parseBalanceResponse(data: unknown): AssetBalanceState {
  if (data === null || data === undefined) {
    return { status: "unavailable", reason: "missing" };
  }
  const record = data as Record<string, unknown>;
  if (record.stale === true) {
    return { status: "unavailable", reason: "stale" };
  }
  const raw = record.balance ?? record.amount;
  if (raw === null || raw === undefined || raw === "") {
    return { status: "unavailable", reason: "missing" };
  }
  const parsed = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { status: "unavailable", reason: "uninterpretable" };
  }
  return { status: "ready", balance: parsed };
}

function PortfolioBalances() {
  const [balances, setBalances] = useState<Record<string, AssetBalanceState>>(
    () =>
      PORTFOLIO_ASSETS.reduce<Record<string, AssetBalanceState>>((acc, asset) => {
        acc[asset.symbol] = { status: "loading" };
        return acc;
      }, {})
  );

  const loadAsset = useCallback(async (symbol: string) => {
    setBalances((prev) => ({ ...prev, [symbol]: { status: "loading" } }));
    try {
      const res = await fetch(`/api/balances?asset=${encodeURIComponent(symbol)}`);
      if (!res.ok) {
        setBalances((prev) => ({
          ...prev,
          [symbol]: {
            status: "unavailable",
            reason: "missing",
            detail: `Request failed (${res.status})`,
          },
        }));
        return;
      }
      const data = await res.json();
      setBalances((prev) => ({ ...prev, [symbol]: parseBalanceResponse(data) }));
    } catch (err: unknown) {
      setBalances((prev) => ({
        ...prev,
        [symbol]: {
          status: "unavailable",
          reason: "missing",
          detail: err instanceof Error ? err.message : "Failed to load balance",
        },
      }));
    }
  }, []);

  useEffect(() => {
    PORTFOLIO_ASSETS.forEach((asset) => {
      void loadAsset(asset.symbol);
    });
  }, [loadAsset]);

  return (
    <section
      aria-label="Portfolio balances"
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6"
    >
      <h2 className="text-base font-semibold text-white">Portfolio</h2>
      <ul className="mt-4 space-y-2">
        {PORTFOLIO_ASSETS.map((asset) => {
          const state = balances[asset.symbol] ?? { status: "loading" };
          return (
            <li
              key={asset.symbol}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-900/60 p-3 text-sm text-slate-200"
            >
              <div>
                <span className="font-medium text-white">{asset.symbol}</span>
                <span className="ml-2 text-xs text-slate-400">{asset.name}</span>
              </div>
              <div className="flex items-center gap-3">
                {state.status === "loading" && (
                  <span role="status" className="text-slate-400">
                    Loading…
                  </span>
                )}
                {state.status === "ready" && (
                  <span className="font-medium text-white">
                    {state.balance === 0
                      ? "0"
                      : state.balance.toLocaleString(undefined, {
                          maximumFractionDigits: 6,
                        })}
                  </span>
                )}
                {state.status === "unavailable" && (
                  <div className="flex flex-wrap items-center gap-2 text-right">
                    <span role="alert" className="text-amber-200">
                      Unavailable: {UNAVAILABLE_REASON_COPY[state.reason]}
                      {state.detail ? ` (${state.detail})` : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => void loadAsset(asset.symbol)}
                      className="rounded-lg border border-white/20 px-2 py-1 text-xs text-slate-200 hover:bg-white/10"
                    >
                      Retry
                    </button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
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
        <PortfolioBalances />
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
