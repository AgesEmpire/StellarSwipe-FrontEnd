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

type EligibilityState = "ready" | "action-needed" | "unavailable";

interface CopyRulePrerequisite {
  id: string;
  label: string;
  state: EligibilityState;
  detail: string;
}

const SUPPORTED_NETWORKS = ["mainnet", "testnet", "futurenet"];

function getEligibilityState(
  walletConnected: boolean,
  network: string | null,
): CopyRulePrerequisite[] {
  const networkSupported = network !== null && SUPPORTED_NETWORKS.includes(network);

  return [
    {
      id: "wallet",
      label: "Wallet connection",
      state: walletConnected ? "ready" : "action-needed",
      detail: walletConnected
        ? "Wallet is connected."
        : "Connect a wallet to enable copy rules.",
    },
    {
      id: "network",
      label: "Supported network",
      state: network === null ? "action-needed" : networkSupported ? "ready" : "unavailable",
      detail:
        network === null
          ? "Select a network to check eligibility."
          : networkSupported
            ? `Connected to supported network: ${network}.`
            : `Network "${network}" is not supported for copy rules.`,
    },
  ];
}

function CopyRuleEligibility() {
  const [walletConnected, setWalletConnected] = useState(false);
  const [network, setNetwork] = useState<string | null>(null);

  const refresh = useCallback(() => {
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      freighter?: { isConnected?: () => Promise<{ isConnected: boolean }> };
      stellarNetwork?: string;
    };
    const connected = Boolean(win.freighter);
    setWalletConnected(connected);
    setNetwork(win.stellarNetwork ?? null);
  }, []);

  useEffect(() => {
    refresh();
    const onWalletChange = () => refresh();
    const onNetworkChange = () => refresh();
    window.addEventListener("wallet:changed", onWalletChange);
    window.addEventListener("network:changed", onNetworkChange);
    window.addEventListener("focus", onWalletChange);
    return () => {
      window.removeEventListener("wallet:changed", onWalletChange);
      window.removeEventListener("network:changed", onNetworkChange);
      window.removeEventListener("focus", onWalletChange);
    };
  }, [refresh]);

  const prerequisites = useMemo(
    () => getEligibilityState(walletConnected, network),
    [walletConnected, network],
  );

  const allReady = prerequisites.every((p) => p.state === "ready");

  return (
    <section
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6 space-y-3"
      aria-label="Copy-rule eligibility"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-white">Copy-rule eligibility</h2>
        <span
          className={
            allReady
              ? "text-xs font-medium text-emerald-400"
              : "text-xs font-medium text-amber-400"
          }
        >
          {allReady ? "Ready to enable" : "Action needed"}
        </span>
      </div>
      <ul className="space-y-2">
        {prerequisites.map((prereq) => (
          <li
            key={prereq.id}
            className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2"
          >
            <div>
              <p className="text-sm text-white">{prereq.label}</p>
              <p className="text-xs text-slate-400">{prereq.detail}</p>
            </div>
            <span
              className={
                prereq.state === "ready"
                  ? "text-xs font-medium text-emerald-400"
                  : prereq.state === "action-needed"
                    ? "text-xs font-medium text-amber-400"
                    : "text-xs font-medium text-rose-400"
              }
            >
              {prereq.state === "ready"
                ? "Ready"
                : prereq.state === "action-needed"
                  ? "Action needed"
                  : "Unavailable"}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function AppPage() {
  return (
    <AppShell>
      <div className="space-y-4">
        <LiquidityManager />
        <SwapInterface />
        <CopyRuleEligibility />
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
