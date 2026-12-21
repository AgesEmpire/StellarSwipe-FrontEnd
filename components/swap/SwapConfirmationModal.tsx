"use client";

import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, X } from "lucide-react";

export interface SwapConfirmationDetails {
  txHash: string;
  inputToken: string;
  inputAmount: string;
  outputToken: string;
  outputAmount: string;
  feePaid: string;
}

interface SwapConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  details: SwapConfirmationDetails | null;
}

const STELLAR_EXPERT_TX_URL = "https://stellar.expert/explorer/public/tx/";

export default function SwapConfirmationModal({
  isOpen,
  onClose,
  details,
}: SwapConfirmationModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setCopied(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !details) {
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

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="swap-confirmation-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
              <Check className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="swap-confirmation-title"
                className="text-lg font-semibold text-white"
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
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 space-y-3">
          <div className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3">
            <span className="text-sm text-slate-400">You paid</span>
            <span className="text-sm font-medium text-white">
              {details.inputAmount} {details.inputToken}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3">
            <span className="text-sm text-slate-400">You received</span>
            <span className="text-sm font-medium text-emerald-400">
              {details.outputAmount} {details.outputToken}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3">
            <span className="text-sm text-slate-400">Fee paid</span>
            <span className="text-sm font-medium text-white">
              {details.feePaid}
            </span>
          </div>
          <div className="rounded-xl bg-white/5 px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-slate-400">Transaction hash</span>
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy transaction hash"
                className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <p className="mt-1 break-all font-mono text-xs text-slate-300">
              {details.txHash}
            </p>
          </div>
        </div>

        <a
          href={`${STELLAR_EXPERT_TX_URL}${details.txHash}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-400"
        >
          View on Stellar Expert
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>
    </div>
  );
}
