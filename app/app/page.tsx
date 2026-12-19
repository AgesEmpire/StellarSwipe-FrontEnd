"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { SignalFeedServer } from "@/components/signal/SignalFeedServer";
import { SignalCardSkeleton } from "@/components/SignalCardSkeleton";
import { TransactionHistory } from "@/components/history/TransactionHistory";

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

type RecentRecipient = {
  address: string;
  label: string;
};

function shortenAddress(address: string): string {
  if (address.length <= 12) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

function RecentRecipientPicker({
  onSelect,
}: {
  onSelect: (address: string) => void;
}) {
  const [recipients, setRecipients] = useState<RecentRecipient[]>([]);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(RECENT_RECIPIENTS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setRecipients(
            parsed.filter(
              (item): item is RecentRecipient =>
                item &&
                typeof item.address === "string" &&
                typeof item.label === "string"
            )
          );
        }
      }
    } catch {
      // Ignore storage access errors.
    }
  }, []);

  const removeRecipient = useCallback((address: string) => {
    setRecipients((prev) => {
      const next = prev.filter((item) => item.address !== address);
      try {
        window.localStorage.setItem(RECENT_RECIPIENTS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage access errors.
      }
      return next;
    });
  }, []);

  const toggleReveal = useCallback((address: string) => {
    setRevealed((prev) => ({ ...prev, [address]: !prev[address] }));
  }, []);

  if (recipients.length === 0) return null;

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3">
      <p className="mb-2 text-sm font-medium text-slate-200">Recent recipients</p>
      <ul className="space-y-2">
        {recipients.map((recipient) => {
          const isRevealed = Boolean(revealed[recipient.address]);
          return (
            <li
              key={recipient.address}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-sm text-slate-100">{recipient.label}</p>
                <p className="break-all font-mono text-xs text-slate-400">
                  {isRevealed
                    ? recipient.address
                    : shortenAddress(recipient.address)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleReveal(recipient.address)}
                  className="rounded-lg border border-white/10 px-2 py-1 text-xs text-slate-200 hover:bg-white/5"
                  aria-label={
                    isRevealed
                      ? `Hide full address for ${recipient.label}`
                      : `Reveal full address for ${recipient.label}`
                  }
                >
                  {isRevealed ? "Hide" : "Reveal"}
                </button>
                <button
                  type="button"
                  onClick={() => onSelect(recipient.address)}
                  className="rounded-lg border border-sky-500/40 px-2 py-1 text-xs text-sky-300 hover:bg-sky-500/10"
                >
                  Use
                </button>
                <button
                  type="button"
                  onClick={() => removeRecipient(recipient.address)}
                  className="rounded-lg border border-white/10 px-2 py-1 text-xs text-rose-300 hover:bg-rose-500/10"
                  aria-label={`Remove ${recipient.label} from recent recipients`}
                >
                  Remove
                </button>
              </div>
            </li>
          );
        })}
      </ul>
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
        <RecentRecipientPicker onSelect={() => {}} />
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
