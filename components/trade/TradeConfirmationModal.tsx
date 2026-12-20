"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X, ArrowDown, Loader2, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/**
 * #1220 — Swap Confirmation Step with Summary Review.
 *
 * Final review step shown between the swap input form and submission: a
 * read-only summary of the trade (amounts, rate, fee, min received, slippage)
 * that the user must explicitly confirm before the transaction is sent.
 */

export interface TradeConfirmationSummary {
  fromSymbol: string;
  toSymbol: string;
  fromAmount: string;
  toAmount: string;
  rate: string;
  networkFee: string;
  minReceived: string;
  slippagePct: number;
}

interface TradeConfirmationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  summary: TradeConfirmationSummary | null;
  onConfirm: () => Promise<void>;
}

export function TradeConfirmationModal({
  open,
  onOpenChange,
  summary,
  onConfirm,
}: TradeConfirmationModalProps) {
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function handleOpenChange(next: boolean) {
    if (!next) {
      setIsSubmitting(false);
      setError(null);
    }
    onOpenChange(next);
  }

  async function handleConfirm() {
    setIsSubmitting(true);
    setError(null);
    try {
      await onConfirm();
      handleOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Swap failed. Please try again."
      );
      setIsSubmitting(false);
    }
  }

  if (!summary) return null;

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby="trade-confirmation-desc"
          className={cn(
            "fixed left-1/2 top-1/2 z-50 w-[90vw] max-w-sm -translate-x-1/2 -translate-y-1/2",
            "rounded-xl border bg-card p-5 shadow-xl"
          )}
        >
          <div className="flex items-center justify-between mb-3">
            <Dialog.Title className="text-sm font-semibold">
              Confirm swap
            </Dialog.Title>
            <Dialog.Close
              aria-label="Close"
              className="rounded p-1 text-muted-foreground hover:bg-accent"
            >
              <X size={16} />
            </Dialog.Close>
          </div>
          <Dialog.Description id="trade-confirmation-desc" className="sr-only">
            Review the trade summary below before confirming the swap.
          </Dialog.Description>

          <div
            data-testid="trade-confirmation-summary"
            className="space-y-2 rounded-lg border bg-muted/30 p-3 text-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">You pay</span>
              <span className="font-medium">
                {summary.fromAmount} {summary.fromSymbol}
              </span>
            </div>
            <div className="flex justify-center text-muted-foreground">
              <ArrowDown size={14} aria-hidden="true" />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">You receive (est.)</span>
              <span className="font-medium">
                {summary.toAmount} {summary.toSymbol}
              </span>
            </div>

            <hr className="my-1 border-border" />

            <SummaryRow label="Rate" value={summary.rate} />
            <SummaryRow label="Slippage tolerance" value={`${summary.slippagePct}%`} />
            <SummaryRow label="Minimum received" value={summary.minReceived} />
            <SummaryRow label="Network fee" value={summary.networkFee} />
          </div>

          {error && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-md bg-red-500/10 px-3 py-2 text-xs text-red-500"
            >
              <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
              {error}
            </div>
          )}

          <div className="mt-4 flex gap-2">
            <Dialog.Close asChild>
              <Button variant="outline" className="flex-1" disabled={isSubmitting}>
                Cancel
              </Button>
            </Dialog.Close>
            <Button
              className="flex-1"
              onClick={handleConfirm}
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              data-testid="confirm-swap-button"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={14} className="mr-2 animate-spin" aria-hidden="true" />
                  Confirming…
                </>
              ) : (
                "Confirm swap"
              )}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span>{value}</span>
    </div>
  );
}
