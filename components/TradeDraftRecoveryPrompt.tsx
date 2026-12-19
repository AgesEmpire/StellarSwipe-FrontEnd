"use client";

import { AlertTriangle, RotateCcw, Trash2 } from "lucide-react";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { Button } from "@/components/ui/button";
import {
  describeTradeDraft,
  isQuoteExpired,
  type TradeDraft,
} from "@/lib/tradeDraft";

interface TradeDraftRecoveryPromptProps {
  draft: TradeDraft;
  onRestore: () => void;
  onDiscard: () => void;
}

/**
 * Accessible recovery prompt shown when a saved trade draft is found (#1281).
 * The draft is identified with a safe summary only (no wallet data).
 */
export function TradeDraftRecoveryPrompt({
  draft,
  onRestore,
  onDiscard,
}: TradeDraftRecoveryPromptProps) {
  const focusTrapRef = useFocusTrap({
    isActive: true,
    initialFocus: "#trade-draft-restore",
  });

  const summary = describeTradeDraft(draft);
  const quoteExpired = isQuoteExpired(draft.quoteUpdatedAt);

  return (
    <div className="fixed inset-0 z-modal flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-overlay/60 backdrop-blur-sm"
        aria-hidden="true"
      />

      <div
        ref={focusTrapRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="trade-draft-recovery-title"
        aria-describedby="trade-draft-recovery-description"
        className="relative z-overlay w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start gap-3">
          <span
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-warning/15 text-accent-warning"
            aria-hidden="true"
          >
            <AlertTriangle size={18} />
          </span>
          <div>
            <h2
              id="trade-draft-recovery-title"
              className="text-lg font-semibold text-foreground"
            >
              Unfinished trade found
            </h2>
            <p
              id="trade-draft-recovery-description"
              className="mt-1 text-sm text-foreground-muted"
            >
              You have a saved trade draft: {summary}. Restore it to continue, or
              discard it.
            </p>
          </div>
        </div>

        {quoteExpired && (
          <p
            role="status"
            className="mt-4 rounded-md border border-accent-warning/40 bg-accent-warning/10 px-3 py-2 text-xs text-foreground"
          >
            The quote for this draft has expired. It will refresh before you
            submit.
          </p>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            id="trade-draft-discard"
            type="button"
            variant="outline"
            onClick={onDiscard}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            <Trash2 size={15} aria-hidden="true" />
            Discard draft
          </Button>
          <Button
            id="trade-draft-restore"
            type="button"
            onClick={onRestore}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            <RotateCcw size={15} aria-hidden="true" />
            Restore draft
          </Button>
        </div>
      </div>
    </div>
  );
}
