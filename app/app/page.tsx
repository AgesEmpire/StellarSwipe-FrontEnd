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

type OpenCopiedPosition = {
  id: string;
  asset: string;
  source?: string | null;
  entryValue?: number | string | null;
  currentValue?: number | string | null;
};

type TakeProfitTarget = {
  mode: "price" | "return";
  value: number;
};

function formatValue(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return String(value);
  return num.toLocaleString(undefined, { maximumFractionDigits: 6 });
}

function validateTakeProfitTarget(
  mode: "price" | "return",
  raw: string,
): { target?: TakeProfitTarget; error?: string } {
  const trimmed = raw.trim();
  if (trimmed === "") return { error: "Enter a target value." };
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return { error: "Target must be a number." };
  if (mode === "price") {
    if (num <= 0) return { error: "Target price must be greater than 0." };
  } else {
    if (num <= 0) return { error: "Return threshold must be greater than 0%." };
  }
  return { target: { mode, value: num } };
}

function formatTarget(target: TakeProfitTarget): string {
  if (target.mode === "price") {
    return `${formatValue(target.value)} (price)`;
  }
  return `+${formatValue(target.value)}% (return)`;
}

function OpenCopiedPositions() {
  const [positions, setPositions] = useState<OpenCopiedPosition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [targets, setTargets] = useState<Record<string, TakeProfitTarget>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftMode, setDraftMode] = useState<"price" | "return">("price");
  const [draftValue, setDraftValue] = useState<string>("");
  const [draftError, setDraftError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/trades?status=open&copied=true", {
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const data = await res.json();
      const list: OpenCopiedPosition[] = Array.isArray(data)
        ? data
        : Array.isArray(data?.positions)
          ? data.positions
          : Array.isArray(data?.trades)
            ? data.trades
            : [];
      setPositions(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load positions");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const hasPartialData = useMemo(
    () =>
      positions.some(
        (p) =>
          !p.source ||
          p.entryValue === null ||
          p.entryValue === undefined ||
          p.currentValue === null ||
          p.currentValue === undefined,
      ),
    [positions],
  );

  const startEditing = (positionId: string) => {
    const existing = targets[positionId];
    setEditingId(positionId);
    setDraftMode(existing?.mode ?? "price");
    setDraftValue(existing ? String(existing.value) : "");
    setDraftError(null);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setDraftValue("");
    setDraftError(null);
  };

  const saveTarget = (positionId: string) => {
    const { target, error: validationError } = validateTakeProfitTarget(
      draftMode,
      draftValue,
    );
    if (!target) {
      setDraftError(validationError ?? "Invalid target.");
      return;
    }
    setTargets((prev) => ({ ...prev, [positionId]: target }));
    cancelEditing();
  };

  const clearTarget = (positionId: string) => {
    setTargets((prev) => {
      const next = { ...prev };
      delete next[positionId];
      return next;
    });
  };

  return (
    <section
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6"
      aria-label="Open copied positions"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Open copied positions
          </h2>
          <p className="text-sm text-slate-400">
            Current exposure from copied signals.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-slate-200 hover:bg-white/5"
          disabled={loading}
        >
          Refresh
        </button>
      </div>

      {loading ? (
        <div role="status" aria-label="Loading open copied positions" className="space-y-3">
          <span className="sr-only">Loading open copied positions…</span>
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-12 animate-pulse rounded-xl bg-white/5"
            />
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200"
        >
          {error}
        </div>
      ) : positions.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-6 text-center text-sm text-slate-400">
          No open copied positions right now.
        </div>
      ) : (
        <>
          {hasPartialData && (
            <p className="mb-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              Some positions are missing source or value data.
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-3 py-2">Asset</th>
                  <th className="px-3 py-2">Source</th>
                  <th className="px-3 py-2">Entry</th>
                  <th className="px-3 py-2">Current</th>
                  <th className="px-3 py-2">Take-profit target</th>
                </tr>
              </thead>
              <tbody>
                {positions.map((p) => {
                  const target = targets[p.id];
                  const isEditing = editingId === p.id;
                  return (
                    <tr key={p.id} className="border-t border-white/5">
                      <td className="px-3 py-2 font-medium text-white">
                        {p.asset || "—"}
                      </td>
                      <td className="px-3 py-2 text-slate-300">
                        {p.source || "—"}
                      </td>
                      <td className="px-3 py-2 text-slate-300">
                        {formatValue(p.entryValue)}
                      </td>
                      <td className="px-3 py-2 text-slate-300">
                        {formatValue(p.currentValue)}
                      </td>
                      <td className="px-3 py-2 text-slate-300">
                        {isEditing ? (
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <select
                                aria-label={`Target type for ${p.asset || p.id}`}
                                value={draftMode}
                                onChange={(e) => {
                                  setDraftMode(
                                    e.target.value === "return" ? "return" : "price",
                                  );
                                  setDraftError(null);
                                }}
                                className="rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-xs text-slate-200"
                              >
                                <option value="price">Target price</option>
                                <option value="return">Return %</option>
                              </select>
                              <input
                                type="number"
                                inputMode="decimal"
                                step="any"
                                aria-label={`Take-profit target for ${p.asset || p.id}`}
                                value={draftValue}
                                onChange={(e) => {
                                  setDraftValue(e.target.value);
                                  setDraftError(null);
                                }}
                                placeholder={
                                  draftMode === "price" ? "e.g. 120.5" : "e.g. 15"
                                }
                                className="w-28 rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-xs text-slate-200"
                              />
                            </div>
                            {draftError && (
                              <p role="alert" className="text-xs text-red-300">
                                {draftError}
                              </p>
                            )}
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => saveTarget(p.id)}
                                className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-xs text-emerald-200 hover:bg-emerald-500/20"
                              >
                                Save target
                              </button>
                              <button
                                type="button"
                                onClick={cancelEditing}
                                className="rounded-lg border border-white/10 px-2 py-1 text-xs text-slate-300 hover:bg-white/5"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : target ? (
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-white">
                                {formatTarget(target)}
                              </span>
                              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] uppercase tracking-wide text-emerald-200">
                                Active
                              </span>
                            </div>
                            <p className="text-xs text-slate-400">
                              Target set — not yet executed.
                            </p>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => startEditing(p.id)}
                                className="rounded-lg border border-white/10 px-2 py-1 text-xs text-slate-300 hover:bg-white/5"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => clearTarget(p.id)}
                                className="rounded-lg border border-white/10 px-2 py-1 text-xs text-slate-300 hover:bg-white/5"
                              >
                                Clear
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-500">
                              No target set
                            </span>
                            <button
                              type="button"
                              onClick={() => startEditing(p.id)}
                              className="rounded-lg border border-white/10 px-2 py-1 text-xs text-slate-300 hover:bg-white/5"
                            >
                              Set target
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

export default function AppPage() {
  return (
    <AppShell>
      <div className="space-y-4">
        <LiquidityManager />
        <SwapInterface />
        <Suspense fallback={<SignalFeedSkeleton />}>
          <SignalFeedServer />
        </Suspense>
      </div>
      <section className="mt-6" aria-label="Open copied positions">
        <OpenCopiedPositions />
      </section>
      <section className="mt-6" aria-label="Transaction history">
        <TransactionHistory />
      </section>
    </AppShell>
  );
}
