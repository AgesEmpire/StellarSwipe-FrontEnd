"use client";

import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, X } from "lucide-react";

export interface SwapConfirmationDetails {
  txHash: string;
  inputAmount: string;
  inputSymbol: string;
  outputAmount: string;
  outputSymbol: string;
  feePaid: string;
  feeSymbol?: string;
}

interface SwapConfirmationModalProps {
  open: boolean;
  details: SwapConfirmationDetails | null;
  onClose: () => void;
}

const STELLAR_EXPERT_TX_URL = "https://stellar.expert/explorer/public/tx/";

export default function SwapConfirmationModal({
  open,
  details,
  onClose,
}: SwapConfirmationModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      setCopied(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open || !details) {
    return null;
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(details.txHash);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const shortHash =
    details.txHash.length > 16
      ? `${details.txHash.slice(0, 8)}...${details.txHash.slice(-8)}`
      : details.txHash;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="w-full max-w-md rounded-2xl bg-slate-900 p-6 text-white shadow-xl"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="swap-confirmation-title"
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
              <Check className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="swap-confirmation-title"
                className="text-lg font-semibold"
              >
                Swap Successful
              </h2>
              <p className="text-sm text-slate-400">
                Your transaction has been confirmed.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close confirmation modal"
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 space-y-3 rounded-xl bg-slate-800/60 p-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">You paid</span>
            <span className="font-medium">
              {details.inputAmount} {details.inputSymbol}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">You received</span>
            <span className="font-medium">
              {details.outputAmount} {details.outputSymbol}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Fee paid</span>
            <span className="font-medium">
              {details.feePaid} {details.feeSymbol ?? "XLM"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-slate-700 pt-3">
            <span className="text-slate-400">Transaction hash</span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs" title={details.txHash}>
                {shortHash}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy transaction hash"
                className="rounded-md p-1 text-slate-400 transition hover:bg-slate-700 hover:text-white"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <a
            href={`${STELLAR_EXPERT_TX_URL}${details.txHash}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-400"
          >
            View on Stellar Expert
            <ExternalLink className="h-4 w-4" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
