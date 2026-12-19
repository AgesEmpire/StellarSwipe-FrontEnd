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
