"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { SignalFeedServer } from "@/components/signal/SignalFeedServer";
import { SignalCardSkeleton } from "@/components/SignalCardSkeleton";
import { TransactionHistory } from "@/components/history/TransactionHistory";

const HIDE_ZERO_BALANCE_KEY = "handsoff:hide-zero-balance";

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

type AssetIssuerMetadata = {
  issuerDomain?: string | null;
  issuerWebsite?: string | null;
  verificationStatus?: "verified" | "unverified" | null;
  verificationContext?: string | null;
};

function getSafeExternalUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

function AssetIssuerDetails({ metadata }: { metadata?: AssetIssuerMetadata | null }) {
  const issuerDomain = metadata?.issuerDomain?.trim() || null;
  const websiteUrl = getSafeExternalUrl(metadata?.issuerWebsite);
  const verificationStatus = metadata?.verificationStatus ?? null;
  const verificationContext = metadata?.verificationContext?.trim() || null;

  if (!issuerDomain && !websiteUrl && !verificationStatus && !verificationContext) {
    return null;
  }

  return (
    <div className="mt-2 space-y-1 text-xs text-slate-400">
      {issuerDomain && (
        <p>
          Issuer domain: <span className="text-slate-200">{issuerDomain}</span>
        </p>
      )}
      {websiteUrl && (
        <p>
          Issuer website:{" "}
          <a
            href={websiteUrl}
            target="_blank"
            rel="noopener noreferrer external"
            className="text-sky-400 underline underline-offset-2 hover:text-sky-300"
          >
            {websiteUrl}
            <span className="sr-only"> (opens in a new tab)</span>
            <span aria-hidden="true"> ↗</span>
          </a>
        </p>
      )}
      {verificationStatus === "verified" && (
        <p className="text-emerald-400">
          Verification: verified
          {verificationContext ? ` — ${verificationContext}` : ""}
        </p>
      )}
      {verificationStatus === "unverified" && (
        <p>
          Verification: unverified
          {verificationContext ? ` — ${verificationContext}` : ""}
        </p>
      )}
      {!verificationStatus && verificationContext && (
        <p>Verification context: {verificationContext}</p>
      )}
    </div>
  );
}

export default function AppPage() {
  return (
    <AppShell>
      <div className="space-y-4">
        <HideZeroBalancePreference />
        <LiquidityManager />
        <SwapInterface />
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
