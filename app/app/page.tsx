"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { SignalFeedServer } from "@/components/signal/SignalFeedServer";
import { SignalCardSkeleton } from "@/components/SignalCardSkeleton";
import { TransactionHistory } from "@/components/history/TransactionHistory";
import { TokenSwapModal } from "@/components/trade/TokenSwapModal";
import { Button } from "@/components/ui/button";

const LiquidityManager = lazy(() => import("@/components/LiquidityManager"));
const SwapInterface = lazy(() => import("@/components/SwapInterface"));

const MAX_COPY_AMOUNT_STORAGE_KEY = "handsoff:maxCopyAmount";
const DEFAULT_MAX_COPY_AMOUNT = 1000;

function parseMaxCopyAmount(raw: string | null): number {
  if (raw === null) return DEFAULT_MAX_COPY_AMOUNT;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_MAX_COPY_AMOUNT;
  return parsed;
}

const HIDE_ZERO_BALANCE_KEY = "handsoff:hide-zero-balance";
const RECENT_RECIPIENTS_KEY = "handsoff:recent-recipients";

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

function HideZeroBalancePreference() {
  const [hideZeroBalance, setHideZeroBalance] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(HIDE_ZERO_BALANCE_KEY);
      if (stored !== null) {
        setHideZeroBalance(stored === "true");
      }
    } catch {
      // Ignore storage access errors (e.g. private mode).
    }
    setHydrated(true);
  }, []);

  const toggle = useCallback(() => {
    setHideZeroBalance((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(HIDE_ZERO_BALANCE_KEY, String(next));
      } catch {
        // Ignore storage access errors.
      }
      return next;
    });
  }, []);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3">
      <label className="flex items-center gap-2 text-sm text-slate-200">
        <input
          type="checkbox"
          className="h-4 w-4 accent-sky-500"
          checked={hideZeroBalance}
          onChange={toggle}
          disabled={!hydrated}
          aria-describedby="hide-zero-balance-hint"
        />
        <span>Hide zero-balance issued assets</span>
      </label>
      <span id="hide-zero-balance-hint" className="text-xs text-slate-400">
        {hideZeroBalance
          ? "Zero-balance trustlines are hidden from the primary holdings view. Manage them in the management view."
          : "Zero-balance trustlines are shown in the primary holdings view."}
      </span>
    </div>
  );
}

function SwapPanelSkeleton() {
  return (
    <div
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6 space-y-4"
      role="status"
      aria-label="Loading swap interface"
    >
      <span className="sr-only">Loading swap interface…</span>
      <div className="h-10 w-full rounded-xl bg-white/5" />
      <div className="h-10 w-full rounded-xl bg-white/5" />
      <div className="h-12 w-full rounded-xl bg-white/5" />
    </div>
  );
}

function MaxCopyAmountSetting() {
  const [value, setValue] = useState<string>(String(DEFAULT_MAX_COPY_AMOUNT));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(MAX_COPY_AMOUNT_STORAGE_KEY);
      setValue(String(parseMaxCopyAmount(stored)));
    } catch {
      // ignore storage access errors
    }
  }, []);

  const handleChange = (next: string) => {
    setValue(next);
    const parsed = Number(next);
    if (!next.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      setError("Enter a positive amount greater than 0.");
      return;
    }
    if (parsed > 1_000_000) {
      setError("Maximum copy amount cannot exceed 1,000,000.");
      return;
    }
    setError(null);
    try {
      window.localStorage.setItem(MAX_COPY_AMOUNT_STORAGE_KEY, String(parsed));
    } catch {
      // ignore storage access errors
    }
  };

  return (
    <section
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6"
      aria-label="Maximum amount per copied trade"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-white">
            Maximum amount per copied trade
          </h2>
          <p className="text-xs text-slate-400">
            Signals above this value will be marked and capped before copying.
          </p>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="max-copy-amount" className="sr-only">
            Maximum amount per copied trade
          </label>
          <input
            id="max-copy-amount"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={value}
            onChange={(e) => handleChange(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "max-copy-amount-error" : undefined}
            className="w-40 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-white/30"
          />
          {error ? (
            <p id="max-copy-amount-error" className="text-xs text-rose-400">
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}

  const [holdings] = useState<Holding[]>([]);
  const [balanceSnapshots] = useState<BalanceSnapshot[]>([]);
  const [signalFeedKey] = useState(0);
  );
}

export default function AppPage() {
  const [holdings] = useState<Holding[]>([]);
  const [balanceSnapshots] = useState<BalanceSnapshot[]>([]);
  const [signalFeedKey] = useState(0);

  return (
    <AppShell>
      <div className="space-y-4">
        <HideZeroBalancePreference />
        <RecentRecipientPicker onSelect={() => {}} />
        <MaxCopyAmountSetting />
        <Suspense fallback={<SwapPanelSkeleton />}>
          <LiquidityManager />
        </Suspense>
        <Suspense fallback={<SwapPanelSkeleton />}>
          <SwapInterface />
        </Suspense>
        <CopyAllocationChart />
        <CopyRuleActivityLog />
        <Suspense fallback={null}>
          <SwapLauncher />
        </Suspense>
        <Suspense fallback={<SignalFeedSkeleton />} key={signalFeedKey}>
          <SignalFeedServer />
        </Suspense>
      </div>
      <PortfolioHoldings holdings={holdings} />
      <HistoricalBalanceSnapshot snapshots={balanceSnapshots} />
      <section className="mt-6" aria-label="Transaction history">
        <TransactionHistory />
      </section>
    </AppShell>
  );
}
