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

const BASE_RESERVE_XLM = 1;
const SUBENTRY_RESERVE_XLM = 0.5;

function MinimumBalanceExplainer() {
  const [balance, setBalance] = useState(10);
  const [trustlines, setTrustlines] = useState(0);
  const [subentries, setSubentries] = useState(0);
  const [plannedTrustlines, setPlannedTrustlines] = useState(0);
  const [plannedSubentries, setPlannedSubentries] = useState(0);

  const currentReserve = useMemo(
    () => BASE_RESERVE_XLM + (trustlines + subentries) * SUBENTRY_RESERVE_XLM,
    [trustlines, subentries],
  );
  const plannedReserve = useMemo(
    () =>
      BASE_RESERVE_XLM +
      (trustlines + plannedTrustlines + subentries + plannedSubentries) *
        SUBENTRY_RESERVE_XLM,
    [trustlines, plannedTrustlines, subentries, plannedSubentries],
  );
  const currentSpendable = Math.max(0, balance - currentReserve);
  const plannedSpendable = Math.max(0, balance - plannedReserve);

  const numberInput = (
    label: string,
    value: number,
    onChange: (value: number) => void,
    step = 1,
  ) => (
    <label className="flex flex-col gap-1 text-xs text-slate-400">
      {label}
      <input
        type="number"
        min={0}
        step={step}
        value={value}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
        className="rounded-lg border border-white/10 bg-slate-900/60 px-2 py-1 text-sm text-white"
      />
    </label>
  );

  return (
    <section
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6 space-y-4"
      aria-label="Stellar minimum-balance explainer"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-white">
          Stellar minimum-balance explainer
        </h2>
        <span className="text-xs font-medium text-slate-400">
          Estimates only
        </span>
      </div>
      <p className="text-xs text-slate-400">
        Stellar accounts must hold a base reserve plus a reserve for each
        trustline and subentry. Values below are estimates based on the
        standard reserve amounts and may differ from network settings.
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {numberInput("XLM balance", balance, setBalance, 0.5)}
        {numberInput("Current trustlines", trustlines, setTrustlines)}
        {numberInput("Current subentries", subentries, setSubentries)}
        {numberInput("Planned trustlines", plannedTrustlines, setPlannedTrustlines)}
        {numberInput("Planned subentries", plannedSubentries, setPlannedSubentries)}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2">
          <p className="text-xs text-slate-400">Current (estimate)</p>
          <p className="text-sm text-white">
            Reserved: {currentReserve.toFixed(2)} XLM
          </p>
          <p className="text-sm text-emerald-400">
            Spendable: {currentSpendable.toFixed(2)} XLM
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2">
          <p className="text-xs text-slate-400">After planned changes (estimate)</p>
          <p className="text-sm text-white">
            Reserved: {plannedReserve.toFixed(2)} XLM
          </p>
          <p className="text-sm text-emerald-400">
            Spendable: {plannedSpendable.toFixed(2)} XLM
          </p>
        </div>
      </div>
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
        <MinimumBalanceExplainer />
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
