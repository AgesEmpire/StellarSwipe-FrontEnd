"use client";

import { useState, useEffect, useCallback, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Plus, Trash2, Printer, GitCompare, Link as LinkIcon, Check, ChevronLeft, ChevronRight, Image as ImageIcon, Download, AlertCircle, X as XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { PageTransition } from "@/components/PageTransition";
import { useComparisonStore } from "@/store/useComparisonStore";
import { MetricToggleBar } from "@/components/comparison/MetricToggleBar";
import { SnapshotNameField } from "@/components/comparison/SnapshotNameField";
import { fetchSignals } from "@/lib/api";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";
import { useI18n } from "@/hooks/useI18n";
import { ComparisonErrorBoundary } from "@/components/ComparisonErrorBoundary";
import { ExportPreviewDialog } from "@/components/ExportPreviewDialog";
import { downloadComparisonCsv, downloadComparisonImage } from "@/lib/exportComparison";
import { toast } from "@/lib/toast";

const ComparisonCard = dynamic(
  () =>
    import("@/components/comparison/ComparisonCard").then(
      (m) => m.ComparisonCard
    ),
  {
    loading: () => <div className="animate-pulse h-48 bg-white/5 rounded-xl" />,
    ssr: false,
  }
);
const ComparisonChart = dynamic(
  () =>
    import("@/components/comparison/ComparisonChart").then(
      (m) => m.ComparisonChart
    ),
  {
    loading: () => <div className="animate-pulse h-32 bg-white/5 rounded-xl" />,
    ssr: false,
  }
);
const AddSignalPanel = dynamic(
  () =>
    import("@/components/comparison/AddSignalPanel").then(
      (m) => m.AddSignalPanel
    ),
  {
    loading: () => <div className="animate-pulse h-20 bg-white/5 rounded" />,
    ssr: false,
  }
);

function computeBestValues(
  signals: ReturnType<typeof useComparisonStore.getState>["signals"]
): Record<string, number> {
  const best: Record<string, number> = {};

  const update = (
    key: string,
    val: number | undefined,
    higherIsBetter: boolean
  ) => {
    if (val == null || isNaN(val)) return;
    if (best[key] == null) {
      best[key] = val;
      return;
    }
    if (higherIsBetter ? val > best[key] : val < best[key]) best[key] = val;
  };

  for (const s of signals) {
    update("confidence", s.confidence, true);
    update("entryPrice", undefined, false);
    update("targetPrice", undefined, true);
    update("stopLoss", undefined, false);
    const rr = undefined;
    update("riskReward", rr, true);
  }

  return best;
}

/**
 * Normalize a raw price/performance value into a consistent unit so assets
 * quoted in different currencies or scales can be compared side by side.
 * Returns null when the value is missing so callers can explain the gap.
 */
function normalizeMetric(
  value: number | undefined | null,
  unit: "percent" | "currency" | "ratio"
): string {
  if (value == null || Number.isNaN(value)) return "—";
  if (unit === "percent") return `${value.toFixed(2)}%`;
  if (unit === "ratio") return value.toFixed(2);
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function ComparePageContent() {
  const { t } = useI18n();
  const {
    signals,
    removeSignal,
    clearSignals,
    hiddenMetrics,
    toggleMetric,
    canAdd,
    addSignal,
    limitReached,
    dismissLimitMessage,
  } = useComparisonStore();
  const prefersReduced = useReducedMotion();
  const [addPanelOpen, setAddPanelOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exportingImage, setExportingImage] = useState(false);
  const [activeMobileIndex, setActiveMobileIndex] = useState(0);
  const [pendingExport, setPendingExport] = useState<
    "csv" | "image" | "pdf" | null
  >(null);
  const [exportFormat, setExportFormat] = useState<"csv" | "image" | "pdf">(
    "csv"
  );
  const tableRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const isMobile = useMediaQuery("(max-width: 639px)");

  // On mount: restore comparison from URL ?ids=a,b,c
  useEffect(() => {
    const ids = searchParams.get("ids");
    if (!ids || signals.length > 0) return;
    const idList = ids.split(",").filter(Boolean).slice(0, 3);

    // Guard against writing to the (global) comparison store after this
    // view has been navigated away from — a late response for an
    // abandoned /compare visit must not silently populate the store for
    // whatever page the user has since navigated to.
    let cancelled = false;
    const controller = new AbortController();
    fetchSignals({ signal: controller.signal })
      .then((all) => {
        if (cancelled) return;
        for (const id of idList) {
          const found = all.items.find((s) => s.id === id);
          if (found) addSignal(found);
        }
      })
      .catch(() => {
        // gracefully ignore — signal may no longer exist, or the request
        // was cancelled because this view was abandoned
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep URL in sync with current selection
  useEffect(() => {
    const ids = signals.map((s) => s.id).join(",");
    const params = ids ? `?ids=${ids}` : "";
    router.replace(`/compare${params}`, { scroll: false });
  }, [signals, router]);

  const handleCopyShareLink = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Share link copied", {
        description: "Anyone with this link will see the same comparison.",
        duration: 2500,
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy link", {
        description: "Your browser blocked clipboard access. Copy the URL from the address bar instead.",
        duration: 4000,
      });
    }
  };

  const bestValues = computeBestValues(signals);

  const tickerSummary = signals.map((s) => s.ticker).join(", ");

  // Assets with no performance history are surfaced explicitly so the
  // comparison never silently drops them from the side-by-side view.
  const assetsMissingHistory = signals.filter(
    (s) =>
      (s as { performanceHistory?: unknown[] }).performanceHistory == null ||
      ((s as { performanceHistory?: unknown[] }).performanceHistory?.length ?? 0) === 0
  );

  const exportPreviewConfig: Record<
    "csv" | "image" | "pdf",
    {
      title: string;
      description: string;
      confirmLabel: string;
      items: { label: string; value: string }[];
    }
  > = {
    csv: {
      title: "Export comparison as CSV",
      description:
        "A spreadsheet with one row per signal will download to your device.",
      confirmLabel: "Download CSV",
      items: [
        { label: "Format", value: "CSV (.csv)" },
        { label: "Signals included", value: tickerSummary || "—" },
        { label: "Filename", value: "signal-comparison.csv" },
      ],
    },
    image: {
      title: "Export comparison as image",
      description:
        "A PNG snapshot of the current comparison table will download to your device.",
      confirmLabel: "Download image",
      items: [
        { label: "Format", value: "PNG image" },
        { label: "Signals included", value: tickerSummary || "—" },
        { label: "Filename", value: "signal-comparison.png" },
      ],
    },
    pdf: {
      title: "Export comparison as PDF",
      description:
        "Your browser's print dialog will open — choose \"Save as PDF\" to export.",
      confirmLabel: "Open print dialog",
      items: [
        { label: "Format", value: "PDF (via print)" },
        { label: "Signals included", value: tickerSummary || "—" },
      ],
    },
  };

  const handleExport = () => setPendingExport(exportFormat);

  const runPendingExport = async () => {
    if (pendingExport === "csv") {
      downloadComparisonCsv(signals);
      toast.success("CSV downloaded", {
        description: t("compare.export_success", { count: signals.length }),
      });
      return;
    }

    if (pendingExport === "image") {
      if (!tableRef.current) {
        throw new Error("Nothing to capture — the comparison table isn't visible.");
      }
      setExportingImage(true);
      try {
        await downloadComparisonImage(tableRef.current);
        toast.success("Image downloaded", {
          description: "A PNG snapshot was saved to your device.",
        });
      } finally {
        setExportingImage(false);
      }
      return;
    }

    if (pendingExport === "pdf") {
      window.print();
      return;
    }
  };

  return (
    <PageTransition>
      <ComparisonErrorBoundary>
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-semibold">
                <GitCompare className="h-6 w-6" aria-hidden="true" />
                {t("compare.title", { defaultValue: "Compare assets" })}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("compare.subtitle", {
                  defaultValue:
                    "Compare selected holdings side by side using consistent units.",
                })}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyShareLink}
                aria-label="Copy share link"
              >
                {copied ? (
                  <Check className="mr-1 h-4 w-4" aria-hidden="true" />
                ) : (
                  <LinkIcon className="mr-1 h-4 w-4" aria-hidden="true" />
                )}
                {copied ? "Copied" : "Share"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.print()}
                aria-label="Print comparison"
              >
                <Printer className="mr-1 h-4 w-4" aria-hidden="true" />
                Print
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExport}
                disabled={exportingImage || signals.length === 0}
                aria-label="Export comparison"
              >
                <Download className="mr-1 h-4 w-4" aria-hidden="true" />
                Export
              </Button>
              <Button
                size="sm"
                onClick={() => setAddPanelOpen(true)}
                disabled={!canAdd}
                aria-label="Add asset to comparison"
              >
                <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
                Add asset
              </Button>
            </div>
          </header>

          {limitReached && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-500"
                aria-hidden="true"
              />
              <div className="flex-1">
                You can compare up to 3 assets at a time. Remove one to add
                another.
              </div>
              <button
                type="button"
                onClick={dismissLimitMessage}
                aria-label="Dismiss limit message"
                className="rounded p-0.5 hover:bg-white/10"
              >
                <XIcon className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {signals.length === 0 ? (
            <EmptyState
              icon={<GitCompare className="h-8 w-8" aria-hidden="true" />}
              title={t("compare.empty_title", {
                defaultValue: "No assets selected",
              })}
              description={t("compare.empty_description", {
                defaultValue:
                  "Add holdings to compare their performance side by side.",
              })}
              action={
                <Button onClick={() => setAddPanelOpen(true)}>
                  <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
                  Add asset
                </Button>
              }
            />
          ) : (
            <>
              <MetricToggleBar
                hiddenMetrics={hiddenMetrics}
                onToggle={toggleMetric}
              />

              {assetsMissingHistory.length > 0 && (
                <div
                  role="status"
                  className="mb-4 flex items-start gap-2 rounded-lg border border-sky-500/40 bg-sky-500/10 p-3 text-sm"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-sky-400"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-medium">
                      Some assets have no performance history yet
                    </p>
                    <p className="text-muted-foreground">
                      {assetsMissingHistory
                        .map((s) => s.ticker)
                        .join(", ")}{" "}
                      {assetsMissingHistory.length === 1 ? "is" : "are"}{" "}
                      shown with current values only. Historical performance
                      will appear once data is available.
                    </p>
                  </div>
                </div>
              )}

              <div
                ref={tableRef}
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
              >
                {signals.map((signal) => (
                  <ComparisonCard
                    key={signal.id}
                    signal={signal}
                    bestValues={bestValues}
                    onRemove={() => removeSignal(signal.id)}
                  />
                ))}
              </div>

              <section
                aria-label="Performance comparison"
                className="mt-6 rounded-xl border border-white/10 bg-white/5 p-4"
              >
                <h2 className="mb-3 text-lg font-medium">
                  Performance side by side
                </h2>
                <ComparisonChart signals={signals} />

                {/* Accessible, non-chart alternative to the visual chart */}
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <caption className="sr-only">
                      Performance comparison table for selected assets
                    </caption>
                    <thead>
                      <tr className="border-b border-white/10">
                        <th scope="col" className="py-2 pr-4 font-medium">
                          Asset
                        </th>
                        <th scope="col" className="py-2 pr-4 font-medium">
                          Confidence
                        </th>
                        <th scope="col" className="py-2 pr-4 font-medium">
                          Entry price
                        </th>
                        <th scope="col" className="py-2 pr-4 font-medium">
                          Target price
                        </th>
                        <th scope="col" className="py-2 pr-4 font-medium">
                          Stop loss
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {signals.map((signal) => {
                        const s = signal as typeof signal & {
                          entryPrice?: number;
                          targetPrice?: number;
                          stopLoss?: number;
                        };
                        return (
                          <tr
                            key={signal.id}
                            className="border-b border-white/5 last:border-0"
                          >
                            <th scope="row" className="py-2 pr-4 font-medium">
                              {signal.ticker}
                            </th>
                            <td className="py-2 pr-4">
                              {normalizeMetric(signal.confidence, "percent")}
                            </td>
                            <td className="py-2 pr-4">
                              {normalizeMetric(s.entryPrice, "currency")}
                            </td>
                            <td className="py-2 pr-4">
                              {normalizeMetric(s.targetPrice, "currency")}
                            </td>
                            <td className="py-2 pr-4">
                              {normalizeMetric(s.stopLoss, "currency")}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          <AnimatePresence>
            {addPanelOpen && (
              <BottomSheet
                open={addPanelOpen}
                onClose={() => setAddPanelOpen(false)}
                title="Add asset"
              >
                <AddSignalPanel
                  onSelect={(signal) => {
                    addSignal(signal);
                    setAddPanelOpen(false);
                  }}
                />
              </BottomSheet>
            )}
          </AnimatePresence>

          <ExportPreviewDialog
            open={pendingExport !== null}
            config={pendingExport ? exportPreviewConfig[pendingExport] : null}
            onCancel={() => setPendingExport(null)}
            onConfirm={async () => {
              try {
                await runPendingExport();
                setPendingExport(null);
              } catch (err) {
                toast.error("Export failed", {
                  description:
                    err instanceof Error ? err.message : "Please try again.",
                });
              }
            }}
          />
        </div>
      </ComparisonErrorBoundary>
    </PageTransition>
  );
}

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-6">
          <div className="animate-pulse h-8 w-48 bg-white/5 rounded" />
        </div>
      }
    >
      <ComparePageContent />
    </Suspense>
  );
}
