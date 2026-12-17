"use client";

import { useEffect, useCallback, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle, ArrowRight, Eye, X, Bell, BellOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTransactionStore } from "@/store/useTransactionStore";
import { showNotification } from "@/lib/notifications";
import { useNotificationPreference } from "@/hooks/useNotificationPreference";
import analyticsService from "@/services/analytics";

const AUTO_DISMISS_MS = 8000;

export function TransactionSuccess() {
  const { success, showSuccess, clearSuccess } = useTransactionStore();
  const [receiptPreview, setReceiptPreview] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");
  const { alertsEnabled, toggleAlerts, categoryPreferences } =
    useNotificationPreference();

  const handleViewPortfolio = useCallback(() => {
    clearSuccess();
  }, [clearSuccess]);

  const handleContinueSwiping = useCallback(
    () => clearSuccess(),
    [clearSuccess]
  );

  const receiptText = useMemo(() => {
    if (!success) return "";
    const status = success.status === "LEDGER_CONFIRMED"
      ? "Ledger-confirmed"
      : "Submitted";
    return [
      "StellarSwipe trade receipt",
      `Status: ${status}`,
      `Asset: ${success.token}`,
      `Amount: ${success.amount}`,
      `Price: ${success.price}`,
      `Fee: ${success.fee}`,
      `Transaction: ${success.hash}`,
      `Time: ${new Date(success.timestamp).toLocaleString()}`,
    ].join("\n");
  }, [success]);

  const handleCopyReceipt = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(receiptText);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
  }, [receiptText]);

  const handleDownloadReceipt = useCallback(() => {
    const blob = new Blob([receiptText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `stellarswipe-receipt-${success?.timestamp ?? Date.now()}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }, [receiptText, success]);

  useEffect(() => {
    if (!showSuccess || !success) return;
    if (alertsEnabled && categoryPreferences.systemUpdates) {
      showNotification("Trade Executed", {
        body: `Your swap for ${success.token} at ${success.price} completed successfully`,
        icon: "✓",
        category: "systemUpdates",
      });
    }
    analyticsService.track("trade_confirmation_success", {
      asset_pair: success.token,
      amount: success.amount,
      price: success.price,
    });
  }, [showSuccess, success, alertsEnabled, categoryPreferences.systemUpdates]);

  useEffect(() => {
    if (!showSuccess) return;
    const timer = setTimeout(clearSuccess, AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [showSuccess, clearSuccess]);

  useEffect(() => {
    if (showSuccess) {
      setReceiptPreview(true);
      setCopyStatus("idle");
    }
  }, [showSuccess, success?.timestamp]);

  if (!success) return null;

  const truncatedHash = `${success.hash.slice(0, 8)}...${success.hash.slice(
    -6
  )}`;

  return (
    <AnimatePresence>
      {showSuccess && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          <motion.div
            className="absolute inset-0 bg-overlay/50 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={clearSuccess}
          />

          <motion.div
            className="relative w-full max-w-md rounded-2xl border border-emerald-500/20 bg-gradient-to-b from-zinc-900 to-zinc-950 p-4 shadow-2xl shadow-emerald-500/10 sm:p-6"
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
          >
            <div className="absolute right-4 top-4 flex gap-2">
              <button
                onClick={() => toggleAlerts(!alertsEnabled)}
                aria-label={
                  alertsEnabled
                    ? "Disable outcome alerts"
                    : "Enable outcome alerts"
                }
                className="rounded-full p-1 text-foreground-subtle transition-colors hover:bg-surface-high hover:text-foreground-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                title={alertsEnabled ? "Alerts enabled" : "Alerts disabled"}
              >
                {alertsEnabled ? (
                  <Bell className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <BellOff className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <button
                onClick={clearSuccess}
                aria-label="Close"
                className="rounded-full p-1 text-foreground-subtle transition-colors hover:bg-surface-high hover:text-foreground-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mb-4 flex justify-center">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{
                  type: "spring",
                  stiffness: 200,
                  damping: 15,
                  delay: 0.1,
                }}
              >
                <div className="relative">
                  <motion.div
                    className="absolute -inset-2 rounded-full bg-accent-success/20 blur-xl"
                    animate={{ scale: [1, 1.15, 1] }}
                    transition={{
                      duration: 2,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                  />
                  <CheckCircle className="relative h-14 w-14 text-accent-success" />
                </div>
              </motion.div>
            </div>

            <motion.h2
              id="tx-success-title"
              className="mb-1 text-center text-xl font-semibold text-foreground"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              Trade Receipt
            </motion.h2>
            <motion.p
              className="mb-6 text-center text-sm text-foreground-muted"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
            >
              {success.status === "LEDGER_CONFIRMED"
                ? "Ledger-confirmed trade"
                : "Submitted — awaiting ledger confirmation"}
            </motion.p>

            <motion.div
              className="mb-6 space-y-3 rounded-xl bg-surface-high p-4"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <DetailRow label="Token" value={success.token} />
              <DetailRow label="Amount" value={success.amount} />
              <DetailRow label="Price" value={success.price} />
              <DetailRow label="Fee" value={success.fee} />
              <div className="flex items-center justify-between border-t border-border pt-3">
                <span className="text-xs text-foreground-subtle">
                  Transaction
                </span>
                <a
                  href={`https://stellar.expert/explorer/testnet/tx/${success.hash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs font-mono text-accent-success transition-colors hover:opacity-80"
                >
                  {truncatedHash}
                  <ArrowRight className="h-3 w-3" />
                </a>
              </div>
            </motion.div>

            {receiptPreview && (
              <motion.section
                aria-label="Trade receipt preview"
                className="mb-4 rounded-xl border border-border bg-surface p-4"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">Receipt preview</h3>
                  <span className={`rounded-full px-2 py-1 text-[11px] font-medium ${
                    success.status === "LEDGER_CONFIRMED"
                      ? "bg-accent-success/15 text-accent-success"
                      : "bg-accent-warning/15 text-accent-warning"
                  }`}>
                    {success.status === "LEDGER_CONFIRMED"
                      ? "Ledger-confirmed"
                      : "Submitted"}
                  </span>
                </div>
                <pre className="whitespace-pre-wrap break-words text-xs leading-relaxed text-foreground-muted">
                  {receiptText}
                </pre>
                <div className="mt-3 flex gap-2">
                  <Button type="button" variant="outline" onClick={handleCopyReceipt} className="flex-1">
                    {copyStatus === "copied" ? "Receipt copied" : "Copy receipt"}
                  </Button>
                  <Button type="button" onClick={handleDownloadReceipt} className="flex-1">
                    Download receipt
                  </Button>
                </div>
                {copyStatus === "error" && (
                  <p role="alert" className="mt-2 text-xs text-accent-danger">
                    Clipboard unavailable. Download the receipt instead.
                  </p>
                )}
              </motion.section>
            )}

            <motion.div
              className="flex flex-col gap-2 sm:flex-row"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 }}
            >
              <Button
                onClick={handleViewPortfolio}
                className="flex-1 gap-2 bg-accent-success text-foreground hover:opacity-90"
              >
                <Eye className="h-4 w-4" />
                View Portfolio
              </Button>
              <Button
                onClick={handleContinueSwiping}
                variant="outline"
                className="flex-1 gap-2"
              >
                Continue Swiping
                <ArrowRight className="h-4 w-4" />
              </Button>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-foreground-subtle">{label}</span>
      <span className="text-sm font-medium text-foreground">{value}</span>
    </div>
  );
}
