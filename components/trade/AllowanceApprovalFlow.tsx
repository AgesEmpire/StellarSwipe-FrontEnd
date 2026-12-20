"use client";

import * as React from "react";
import { ShieldCheck, Loader2, AlertTriangle, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/**
 * #1221 — Token Allowance Approval Flow UI.
 *
 * Guides the user through approving a token allowance before a swap can
 * execute: choose an exact amount or unlimited allowance, submit the
 * approval, and show pending/success/error states distinctly from the swap
 * transaction itself (two-step approve-then-swap pattern).
 */

export type AllowanceApprovalStatus = "idle" | "approving" | "approved" | "error";

interface AllowanceApprovalFlowProps {
  tokenSymbol: string;
  /** Amount required for the pending swap, used as the default exact allowance. */
  requiredAmount: string;
  /** Called with the chosen allowance amount ("unlimited" or an exact string). */
  onApprove: (amount: string | "unlimited") => Promise<void>;
  className?: string;
}

export function AllowanceApprovalFlow({
  tokenSymbol,
  requiredAmount,
  onApprove,
  className,
}: AllowanceApprovalFlowProps) {
  const [mode, setMode] = React.useState<"exact" | "unlimited">("exact");
  const [status, setStatus] = React.useState<AllowanceApprovalStatus>("idle");
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const isBusy = status === "approving";
  const isApproved = status === "approved";

  async function handleApprove() {
    setStatus("approving");
    setErrorMessage(null);
    try {
      await onApprove(mode === "unlimited" ? "unlimited" : requiredAmount);
      setStatus("approved");
    } catch (err) {
      setStatus("error");
      setErrorMessage(
        err instanceof Error ? err.message : "Approval failed. Please try again."
      );
    }
  }

  return (
    <div
      data-testid="allowance-approval-flow"
      className={cn(
        "rounded-xl border bg-card p-4 space-y-3",
        className
      )}
    >
      <div className="flex items-center gap-2">
        <ShieldCheck size={16} className="text-blue-500" aria-hidden="true" />
        <h3 className="text-sm font-semibold">
          Approve {tokenSymbol} spending
        </h3>
      </div>
      <p className="text-xs text-muted-foreground">
        Before swapping, you must authorize this contract to access your{" "}
        {tokenSymbol}. This is a one-time on-chain transaction, separate from
        the swap itself.
      </p>

      {!isApproved && (
        <fieldset
          className="space-y-2"
          disabled={isBusy}
          aria-label="Allowance amount"
        >
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="radio"
              name="allowance-mode"
              checked={mode === "exact"}
              onChange={() => setMode("exact")}
              className="accent-blue-500"
            />
            Exact amount — {requiredAmount} {tokenSymbol}
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="radio"
              name="allowance-mode"
              checked={mode === "unlimited"}
              onChange={() => setMode("unlimited")}
              className="accent-blue-500"
            />
            Unlimited — skip approval on future swaps
          </label>
        </fieldset>
      )}

      {status === "error" && errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md bg-red-500/10 px-3 py-2 text-xs text-red-500"
        >
          <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          {errorMessage}
        </div>
      )}

      {isApproved ? (
        <div
          data-testid="allowance-approved-badge"
          className="flex items-center gap-2 rounded-md bg-green-500/10 px-3 py-2 text-xs font-medium text-green-600"
        >
          <Check size={14} aria-hidden="true" />
          Allowance approved. You can continue with the swap.
        </div>
      ) : (
        <Button
          type="button"
          onClick={handleApprove}
          disabled={isBusy}
          className="w-full"
          aria-busy={isBusy}
        >
          {isBusy ? (
            <>
              <Loader2 size={14} className="mr-2 animate-spin" aria-hidden="true" />
              Approving…
            </>
          ) : status === "error" ? (
            "Retry approval"
          ) : (
            `Approve ${mode === "unlimited" ? "unlimited" : requiredAmount} ${tokenSymbol}`
          )}
        </Button>
      )}
    </div>
  );
}
