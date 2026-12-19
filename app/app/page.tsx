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

type FollowedProvider = {
  id: string;
  name: string;
  /** Current copy capital deployed with this provider, in USD. */
  currentUsage: number | null;
};

const COPY_CAPITAL_TOTAL = 10_000;
const COPY_RISK_ACK_KEY = "copy-trading-risk-acknowledged";

const INITIAL_FOLLOWED_PROVIDERS: FollowedProvider[] = [
  { id: "provider-1", name: "Provider 1", currentUsage: 1_250 },
  { id: "provider-2", name: "Provider 2", currentUsage: null },
];

function CopyAllocationLimits() {
  const [providers] = useState<FollowedProvider[]>(INITIAL_FOLLOWED_PROVIDERS);
  const [limits, setLimits] = useState<Record<string, string>>(() =>
    Object.fromEntries(INITIAL_FOLLOWED_PROVIDERS.map((p) => [p.id, ""]))
  );

  const handleLimitChange = useCallback((id: string, value: string) => {
    setLimits((prev) => ({ ...prev, [id]: value }));
  }, []);

  const parsedLimits = useMemo(() => {
    const result: Record<string, number | null> = {};
    for (const provider of providers) {
      const raw = limits[provider.id]?.trim() ?? "";
      const parsed = Number(raw);
      result[provider.id] =
        raw !== "" && Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
    }
    return result;
  }, [limits, providers]);

  const totalAllocated = useMemo(
    () =>
      Object.values(parsedLimits).reduce<number>(
        (sum, value) => sum + (value ?? 0),
        0
      ),
    [parsedLimits]
  );

  return (
    <section
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6 space-y-4"
      aria-label="Copy allocation limits"
    >
      <header className="space-y-1">
        <h2 className="text-lg font-semibold text-white">
          Copy allocation limits
        </h2>
        <p className="text-sm text-slate-400">
          Assign a maximum amount of copy capital to each followed provider.
          Total allocated: ${totalAllocated.toLocaleString()} of $
          {COPY_CAPITAL_TOTAL.toLocaleString()}.
        </p>
      </header>
      <ul className="space-y-3">
        {providers.map((provider) => {
          const limit = parsedLimits[provider.id];
          const usage = provider.currentUsage;
          const overLimit =
            usage !== null && limit !== null && usage > limit;
          return (
            <li
              key={provider.id}
              className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-white">{provider.name}</span>
                <label className="flex items-center gap-2 text-sm text-slate-300">
                  <span>Limit (USD)</span>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    value={limits[provider.id] ?? ""}
                    onChange={(e) =>
                      handleLimitChange(provider.id, e.target.value)
                    }
                    placeholder="No limit"
                    aria-label={`Copy allocation limit for ${provider.name}`}
                    className="w-28 rounded-lg border border-white/10 bg-slate-950/80 px-2 py-1 text-right text-white"
                  />
                </label>
              </div>
              <div className="text-sm">
                {usage === null ? (
                  <span className="text-amber-400">
                    Position data unavailable — current usage cannot be shown.
                  </span>
                ) : (
                  <span className={overLimit ? "text-rose-400" : "text-slate-300"}>
                    Current usage: ${usage.toLocaleString()}
                    {limit !== null
                      ? ` of $${limit.toLocaleString()} limit`
                      : " (no limit set)"}
                    {overLimit ? " — over limit" : ""}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function CopyRiskExplanation() {
  return (
    <div className="space-y-2 text-sm text-slate-300">
      <p>
        Automated copying mirrors another trader&apos;s trades in your account.
        Their decisions may not match your goals, and you can lose money even
        when the trader you follow is experienced.
      </p>
      <ul className="list-disc space-y-1 pl-5 text-slate-400">
        <li>Copied trades execute automatically and may happen while you are away.</li>
        <li>Market conditions, slippage, and fees can make your results differ from the trader&apos;s.</li>
        <li>Past performance does not guarantee future results.</li>
      </ul>
    </div>
  );
}

function GlobalCopyTradingControl() {
  const [isPaused, setIsPaused] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [showRisk, setShowRisk] = useState(false);
  const [riskChecked, setRiskChecked] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(COPY_RISK_ACK_KEY) === "true") {
        setAcknowledged(true);
      }
    } catch {
      // Storage unavailable — keep automation disabled until acknowledged.
    }
  }, []);

  const handleToggle = useCallback(() => {
    if (isPaused) {
      setIsPaused(false);
      return;
    }
    setConfirming(true);
  }, [isPaused]);

  const confirmPause = useCallback(() => {
    setIsPaused(true);
    setConfirming(false);
  }, []);

  const handleAcknowledge = useCallback(() => {
    if (!riskChecked) return;
    setAcknowledged(true);
    setShowRisk(false);
    try {
      window.localStorage.setItem(COPY_RISK_ACK_KEY, "true");
    } catch {
      // Storage unavailable — acknowledgement still applies for this session.
    }
  }, [riskChecked]);

  return (
    <section
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6 space-y-4"
      aria-label="Global copy trading control"
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-white">
            Global copy trading
          </h2>
          <p className="text-sm text-slate-400">
            Pause or resume automated copying across all followed providers.
          </p>
        </div>
        <span
          className={
            isPaused
              ? "rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-sm font-medium text-amber-300"
              : "rounded-full border border-emerald-400/40 bg-emerald-400/10 px-3 py-1 text-sm font-medium text-emerald-300"
          }
          role="status"
        >
          {isPaused ? "Paused" : "Active"}
        </span>
      </header>
      {!acknowledged ? (
        <div className="space-y-3">
          <p className="text-sm text-amber-200">
            Automated copying is disabled until you review and acknowledge the
            risks.
          </p>
          <button
            type="button"
            onClick={() => setShowRisk(true)}
            className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Review risks and enable automation
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleToggle}
            className={
              isPaused
                ? "rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
                : "rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
            }
          >
            {isPaused ? "Resume copy trading" : "Pause copy trading"}
          </button>
          <span className="text-sm text-slate-400">
            {isPaused
              ? "Automated copying is paused across all providers."
              : "Automated copying is active across all providers."}
          </span>
          <button
            type="button"
            onClick={() => setShowRisk(true)}
            className="rounded-xl border border-white/10 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-900"
          >
            Review copy trading risks
          </button>
        </div>
      )}
      {showRisk && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Automated copying risk acknowledgement"
          className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4 space-y-3"
        >
          <h3 className="text-base font-semibold text-white">
            Risks of automated copying
          </h3>
          <CopyRiskExplanation />
          {!acknowledged && (
            <label className="flex items-start gap-2 text-sm text-amber-100">
              <input
                type="checkbox"
                checked={riskChecked}
                onChange={(e) => setRiskChecked(e.target.checked)}
                className="mt-1"
              />
              <span>
                I understand the risks of automated copying and want to enable
                it.
              </span>
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            {!acknowledged && (
              <button
                type="button"
                onClick={handleAcknowledge}
                disabled={!riskChecked}
                className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Acknowledge and enable
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowRisk(false)}
              className="rounded-xl border border-white/10 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-900"
            >
              Close
            </button>
          </div>
        </div>
      )}
      {confirming && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm pause copy trading"
          className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4 space-y-3"
        >
          <p className="text-sm text-amber-100">
            Pausing stops new automated copies across all providers. It does
            not close your open positions — existing positions remain open and
            are unaffected.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={confirmPause}
              className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
            >
              Confirm pause
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="rounded-xl border border-white/10 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-900"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
