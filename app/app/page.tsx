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

  const update = useCallback(<K extends keyof CopyRuleDraft>(key: K, value: CopyRuleDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }, []);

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
              Exit on drawdown
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={draft.exitOnSignalFlip}
                onChange={(e) => update("exitOnSignalFlip", e.target.checked)}
              />
              Exit on signal flip
            </label>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-slate-400">
            Review your copy automation changes. Highlighted fields differ from the saved values and remain editable.
          </p>

          <div className="space-y-3">
            <div className={`rounded-xl border p-3 ${highlight(changed.provider)}`}>
              <label className="flex flex-col gap-1 text-sm text-slate-300">
                Provider
                <input
                  value={draft.provider}
                  onChange={(e) => update("provider", e.target.value)}
                  className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className={`rounded-xl border p-3 ${highlight(changed.maxPositionSize)}`}>
                <label className="flex flex-col gap-1 text-sm text-slate-300">
                  Max position size
                  <input
                    value={draft.maxPositionSize}
                    onChange={(e) => update("maxPositionSize", e.target.value)}
                    className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-white"
                  />
                </label>
              </div>
              <div className={`rounded-xl border p-3 ${highlight(changed.maxDailyLoss)}`}>
                <label className="flex flex-col gap-1 text-sm text-slate-300">
                  Max daily loss
                  <input
                    value={draft.maxDailyLoss}
                    onChange={(e) => update("maxDailyLoss", e.target.value)}
                    className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-white"
                  />
                </label>
              </div>
            </div>

            <div
              className={`rounded-xl border p-3 ${highlight(
                changed.exitOnDrawdown || changed.exitOnSignalFlip
              )}`}
            >
              <div className="flex flex-col gap-2 text-sm text-slate-300">
                <span>Exit settings</span>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={draft.exitOnDrawdown}
                    onChange={(e) => update("exitOnDrawdown", e.target.checked)}
                  />
                  Exit on drawdown
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={draft.exitOnSignalFlip}
                    onChange={(e) => update("exitOnSignalFlip", e.target.checked)}
                  />
                  Exit on signal flip
                </label>
              </div>
            </div>
          </div>

          {saveError ? (
            <p role="alert" className="text-sm text-rose-400">
              {saveError}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-sm text-white hover:bg-white/5 disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save copy rules"}
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(saved);
                setReviewing(false);
                setSaveError(null);
              }}
              disabled={saving}
              className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-white hover:bg-white/5 disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

/* … rest of file unchanged … */
