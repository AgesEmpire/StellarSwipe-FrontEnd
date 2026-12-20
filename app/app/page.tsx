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

type CopyRuleDraft = {
  provider: string;
  maxPositionSize: string;
  maxDailyLoss: string;
  exitOnDrawdown: boolean;
  exitOnSignalFlip: boolean;
};

const DEFAULT_COPY_RULE_DRAFT: CopyRuleDraft = {
  provider: "",
  maxPositionSize: "",
  maxDailyLoss: "",
  exitOnDrawdown: true,
  exitOnSignalFlip: false,
};

type CopyRulePreview = {
  matchedRules: string[];
  estimatedAmount: number | null;
  stale: boolean;
  generatedAt: number;
};

const PREVIEW_STALE_AFTER_MS = 60_000;

function buildCopyRulePreview(rule: CopyRuleDraft, now: number): CopyRulePreview {
  const matchedRules: string[] = [];
  if (rule.provider.trim()) matchedRules.push(`Provider: ${rule.provider.trim()}`);
  if (rule.maxPositionSize.trim()) matchedRules.push(`Max position size: ${rule.maxPositionSize.trim()}`);
  if (rule.maxDailyLoss.trim()) matchedRules.push(`Max daily loss: ${rule.maxDailyLoss.trim()}`);
  if (rule.exitOnDrawdown) matchedRules.push("Exit on drawdown");
  if (rule.exitOnSignalFlip) matchedRules.push("Exit on signal flip");

  const parsedSize = Number.parseFloat(rule.maxPositionSize);
  const estimatedAmount = Number.isFinite(parsedSize) && parsedSize > 0 ? parsedSize : null;

  return { matchedRules, estimatedAmount, stale: false, generatedAt: now };
}

function CopyRuleReview({
  walletAddress,
  onRequestWalletSwitch,
}: {
  walletAddress: string | null;
  onRequestWalletSwitch: (nextWallet: string) => void;
}) {
  const [draft, setDraft] = useState<CopyRuleDraft>(DEFAULT_COPY_RULE_DRAFT);
  const [saved, setSaved] = useState<CopyRuleDraft>(DEFAULT_COPY_RULE_DRAFT);
  const [reviewing, setReviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pendingWallet, setPendingWallet] = useState<string | null>(null);
  const [walletInput, setWalletInput] = useState("");
  const [preview, setPreview] = useState<CopyRulePreview | null>(null);
  const [previewStale, setPreviewStale] = useState(false);

  const changed = useMemo(
    () => ({
      provider: draft.provider !== saved.provider,
      maxPositionSize: draft.maxPositionSize !== saved.maxPositionSize,
      maxDailyLoss: draft.maxDailyLoss !== saved.maxDailyLoss,
      exitOnDrawdown: draft.exitOnDrawdown !== saved.exitOnDrawdown,
      exitOnSignalFlip: draft.exitOnSignalFlip !== saved.exitOnSignalFlip,
    }),
    [draft, saved]
  );

type OpenCopiedPosition = {
  id: string;
  asset: string;
  source?: string | null;
  entryValue?: number | string | null;
  currentValue?: number | string | null;
};

type TakeProfitTarget = {
  mode: "price" | "return";
  value: number;
};

function formatValue(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return String(value);
  return num.toLocaleString(undefined, { maximumFractionDigits: 6 });
}

function validateTakeProfitTarget(
  mode: "price" | "return",
  raw: string,
): { target?: TakeProfitTarget; error?: string } {
  const trimmed = raw.trim();
  if (trimmed === "") return { error: "Enter a target value." };
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return { error: "Target must be a number." };
  if (mode === "price") {
    if (num <= 0) return { error: "Target price must be greater than 0." };
  } else {
    if (num <= 0) return { error: "Return threshold must be greater than 0%." };
  }
  return { target: { mode, value: num } };
}

function formatTarget(target: TakeProfitTarget): string {
  if (target.mode === "price") {
    return `${formatValue(target.value)} (price)`;
  }
  return `+${formatValue(target.value)}% (return)`;
}

function OpenCopiedPositions() {
  const [positions, setPositions] = useState<OpenCopiedPosition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [targets, setTargets] = useState<Record<string, TakeProfitTarget>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftMode, setDraftMode] = useState<"price" | "return">("price");
  const [draftValue, setDraftValue] = useState<string>("");
  const [draftError, setDraftError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/trades?status=open&copied=true", {
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const data = await res.json();
      const list: OpenCopiedPosition[] = Array.isArray(data)
        ? data
        : Array.isArray(data?.positions)
          ? data.positions
          : Array.isArray(data?.trades)
            ? data.trades
            : [];
      setPositions(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load positions");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const hasPartialData = useMemo(
    () =>
      positions.some(
        (p) =>
          !p.source ||
          p.entryValue === null ||
          p.entryValue === undefined ||
          p.currentValue === null ||
          p.currentValue === undefined,
      ),
    [positions],
  );

  const startEditing = (positionId: string) => {
    const existing = targets[positionId];
    setEditingId(positionId);
    setDraftMode(existing?.mode ?? "price");
    setDraftValue(existing ? String(existing.value) : "");
    setDraftError(null);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setDraftValue("");
    setDraftError(null);
  };

  const saveTarget = (positionId: string) => {
    const { target, error: validationError } = validateTakeProfitTarget(
      draftMode,
      draftValue,
    );
    if (!target) {
      setDraftError(validationError ?? "Invalid target.");
      return;
    }
    setTargets((prev) => ({ ...prev, [positionId]: target }));
    cancelEditing();
  };

  const clearTarget = (positionId: string) => {
    setTargets((prev) => {
      const next = { ...prev };
      delete next[positionId];
      return next;
    });
  };

  return (
    <section
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6"
      aria-label="Open copied positions"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Open copied positions
          </h2>
          <p className="text-sm text-slate-400">
            Current exposure from copied signals.
          </p>
        </div>
      </div>
    </section>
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
    <div className="rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3">
      <label className="flex flex-col gap-1 text-sm text-slate-200">
        <span>Maximum copy amount</span>
        <input
          type="number"
          min={0}
          step="any"
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          className="w-full rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-sm text-white"
        />
      </label>
      {error ? (
        <p className="mt-2 text-xs text-rose-400">{error}</p>
      ) : null}
    </div>
  );
}

  return (
    <section
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6"
      aria-label="Open copied positions"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Open copied positions
          </h2>
          <p className="text-sm text-slate-400">
            Current exposure from copied signals.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-slate-200 hover:bg-white/5"
          disabled={loading}
        >
          Refresh
        </button>
      </div>

      {loading ? (
        <div role="status" aria-label="Loading open copied positions" className="space-y-3">
          <span className="sr-only">Loading open copied positions…</span>
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-12 animate-pulse rounded-xl bg-white/5"
            />
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200"
        >
          {error}
        </div>
      ) : positions.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-6 text-center text-sm text-slate-400">
          No open copied positions right now.
        </div>
      ) : (
        <>
          {hasPartialData && (
            <p className="mb-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              Some positions are missing source or value data.
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-3 py-2">Asset</th>
                  <th className="px-3 py-2">Source</th>
                  <th className="px-3 py-2">Entry</th>
                  <th className="px-3 py-2">Current</th>
                  <th className="px-3 py-2">Take-profit target</th>
                </tr>
              </thead>
              <tbody>
                {positions.map((p) => {
                  const target = targets[p.id];
                  const isEditing = editingId === p.id;
                  return (
                    <tr key={p.id} className="border-t border-white/5">
                      <td className="px-3 py-2 font-medium text-white">
                        {p.asset || "—"}
                      </td>
                      <td className="px-3 py-2 text-slate-300">
                        {p.source || "—"}
                      </td>
                      <td className="px-3 py-2 text-slate-300">
                        {formatValue(p.entryValue)}
                      </td>
                      <td className="px-3 py-2 text-slate-300">
                        {formatValue(p.currentValue)}
                      </td>
                      <td className="px-3 py-2 text-slate-300">
                        {isEditing ? (
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <select
                                aria-label={`Target type for ${p.asset || p.id}`}
                                value={draftMode}
                                onChange={(e) => {
                                  setDraftMode(
                                    e.target.value === "return" ? "return" : "price",
                                  );
                                  setDraftError(null);
                                }}
                                className="rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-xs text-slate-200"
                              >
                                <option value="price">Target price</option>
                                <option value="return">Return %</option>
                              </select>
                              <input
                                type="number"
                                inputMode="decimal"
                                step="any"
                                aria-label={`Take-profit target for ${p.asset || p.id}`}
                                value={draftValue}
                                onChange={(e) => {
                                  setDraftValue(e.target.value);
                                  setDraftError(null);
                                }}
                                placeholder={
                                  draftMode === "price" ? "e.g. 120.5" : "e.g. 15"
                                }
                                className="w-28 rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-xs text-slate-200"
                              />
                            </div>
                            {draftError && (
                              <p role="alert" className="text-xs text-red-300">
                                {draftError}
                              </p>
                            )}
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => saveTarget(p.id)}
                                className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-xs text-emerald-200 hover:bg-emerald-500/20"
                              >
                                Save target
                              </button>
                              <button
                                type="button"
                                onClick={cancelEditing}
                                className="rounded-lg border border-white/10 px-2 py-1 text-xs text-slate-300 hover:bg-white/5"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : target ? (
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-white">
                                {formatTarget(target)}
                              </span>
                              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] uppercase tracking-wide text-emerald-200">
                                Active
                              </span>
                            </div>
                            <p className="text-xs text-slate-400">
                              Target set — not yet executed.
                            </p>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => startEditing(p.id)}
                                className="rounded-lg border border-white/10 px-2 py-1 text-xs text-slate-300 hover:bg-white/5"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => clearTarget(p.id)}
                                className="rounded-lg border border-white/10 px-2 py-1 text-xs text-slate-300 hover:bg-white/5"
                              >
                                Clear
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-500">
                              No target set
                            </span>
                            <button
                              type="button"
                              onClick={() => startEditing(p.id)}
                              className="rounded-lg border border-white/10 px-2 py-1 text-xs text-slate-300 hover:bg-white/5"
                            >
                              Set target
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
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
      <section className="mt-6" aria-label="Open copied positions">
        <OpenCopiedPositions />
      </section>
      <section className="mt-6" aria-label="Transaction history">
        <TransactionHistory />
      </section>
    </AppShell>
  );
}

  );

  const update = useCallback(<K extends keyof CopyRuleDraft>(key: K, value: CopyRuleDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handlePreview = useCallback(() => {
    // Preview only: never signs or submits a transaction.
    setPreview(buildCopyRulePreview(draft, Date.now()));
    setPreviewStale(false);
  }, [draft]);

  useEffect(() => {
    if (!preview) return;
    const timer = window.setTimeout(() => setPreviewStale(true), PREVIEW_STALE_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [preview]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setSaveError(null);
    try {
      // Persist the reviewed copy rules. On failure the draft is preserved.
      await Promise.resolve();
      setSaved(draft);
      setReviewing(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save copy rules.");
    } finally {
      setSaving(false);
    }
  }, [draft]);

  const handleConfirmWalletSwitch = useCallback(() => {
    if (!pendingWallet) return;
    const nextWallet = pendingWallet;
    setPendingWallet(null);
    setWalletInput("");
    // Refresh copy-rule settings for the newly selected wallet context.
    setDraft(DEFAULT_COPY_RULE_DRAFT);
    setSaved(DEFAULT_COPY_RULE_DRAFT);
    setReviewing(false);
    setSaveError(null);
    setPreview(null);
    setPreviewStale(false);
    onRequestWalletSwitch(nextWallet);
  }, [pendingWallet, onRequestWalletSwitch]);

  const handleCancelWalletSwitch = useCallback(() => {
    setPendingWallet(null);
    setWalletInput("");
  }, []);

  const highlight = (isChanged: boolean) =>
    isChanged ? "border-amber-400/60 bg-amber-400/10" : "border-white/10 bg-slate-950/60";

  return (
    <section
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6 space-y-4"
      aria-label="Copy rule review"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-white">Copy rules</h2>
        {!reviewing ? (
          <button
            type="button"
            onClick={() => setReviewing(true)}
            className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-white hover:bg-white/5"
          >
            Review before saving
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-slate-950/60 p-3 text-sm text-slate-300">
        <span className="text-slate-400">Active wallet:</span>
        <span className="font-mono text-white">{walletAddress ?? "Not connected"}</span>
        <input
          value={walletInput}
          onChange={(e) => setWalletInput(e.target.value)}
          className="ml-auto rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-white"
          placeholder="Switch to wallet address"
          aria-label="Wallet address to switch to"
        />
        <button
          type="button"
          disabled={!walletInput.trim() || walletInput.trim() === walletAddress}
          onClick={() => setPendingWallet(walletInput.trim())}
          className="rounded-lg border border-white/10 px-3 py-1.5 text-white hover:bg-white/5 disabled:opacity-50"
        >
          Switch wallet
        </button>
      </div>

      {pendingWallet ? (
        <div
          role="alertdialog"
          aria-label="Confirm wallet switch"
          className="space-y-3 rounded-xl border border-amber-400/60 bg-amber-400/10 p-4 text-sm text-slate-200"
        >
          <p className="font-semibold text-white">Confirm wallet switch</p>
          <p>
            Copy rules and positions currently shown belong to the old wallet{" "}
            <span className="font-mono text-white">{walletAddress ?? "Not connected"}</span>. After switching, the
            settings will refresh for the newly selected wallet{" "}
            <span className="font-mono text-white">{pendingWallet}</span>, and its copy rules and positions will be
            loaded instead.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleConfirmWalletSwitch}
              className="rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-white hover:bg-white/5"
            >
              Confirm switch
            </button>
            <button
              type="button"
              onClick={handleCancelWalletSwitch}
              className="rounded-lg border border-white/10 px-3 py-1.5 text-white hover:bg-white/5"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      <div className="space-y-3 rounded-xl border border-sky-400/40 bg-sky-400/10 p-4 text-sm text-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold text-white">Preview mode — will not submit</p>
          <button
            type="button"
            onClick={handlePreview}
            className="rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-white hover:bg-white/5"
          >
            Preview rules
          </button>
        </div>
        <p className="text-slate-300">
          This preview shows how your current rules would handle a signal. It does not sign or submit a transaction.
        </p>
        {preview ? (
          <div className="space-y-2">
            {previewStale ? (
              <p role="status" className="rounded-lg border border-amber-400/60 bg-amber-400/10 px-3 py-2 text-amber-200">
                This preview is stale. Refresh it to see how your current rules would handle a signal.
              </p>
            ) : null}
            <div>
              <p className="text-slate-400">Matched rules</p>
              {preview.matchedRules.length > 0 ? (
                <ul className="list-disc pl-5 text-white">
                  {preview.matchedRules.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-slate-300">No rules matched.</p>
              )}
            </div>
            <p className="text-slate-300">
              Estimated amount:{" "}
              <span className="font-semibold text-white">
                {preview.estimatedAmount !== null ? preview.estimatedAmount : "—"}
              </span>
            </p>
          </div>
        ) : null}
      </div>

      {!reviewing ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm text-slate-300">
            Provider
            <input
              value={draft.provider}
              onChange={(e) => update("provider", e.target.value)}
              className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-white"
              placeholder="Select provider"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm text-slate-300">
            Max position size
            <input
              value={draft.maxPositionSize}
              onChange={(e) => update("maxPositionSize", e.target.value)}
              className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-white"
              placeholder="e.g. 1000"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm text-slate-300">
            Max daily loss
            <input
              value={draft.maxDailyLoss}
              onChange={(e) => update("maxDailyLoss", e.target.value)}
              className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-white"
              placeholder="e.g. 250"
            />
          </label>
          <div className="flex flex-col gap-2 text-sm text-slate-300">
            <span>Exit settings</span>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={draft.exitOnDrawdown}
                onChange={(e) => update("exitOnDrawdown", e.target.checked)}
              />
              Exit on

/* … truncated 4342 chars — edit only what you need near the top … */
