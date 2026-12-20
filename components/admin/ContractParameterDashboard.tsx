"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export interface ContractParameter {
  key: string;
  label: string;
  value: string | number;
  expected: string | number;
  unit?: string;
  /** Severity if value deviates from expected. */
  severity?: "info" | "warning" | "critical";
  updatedAt: string;
}

const MOCK_PARAMETERS: ContractParameter[] = [
  {
    key: "protocol_fee_bps",
    label: "Protocol fee",
    value: 15,
    expected: 15,
    unit: "bps",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "lp_fee_bps",
    label: "Liquidity provider fee",
    value: 30,
    expected: 30,
    unit: "bps",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "max_slippage_bps",
    label: "Max allowed slippage",
    value: 500,
    expected: 500,
    unit: "bps",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "oracle_staleness_threshold",
    label: "Oracle staleness threshold",
    value: 120,
    expected: 60,
    unit: "s",
    severity: "warning",
    updatedAt: new Date().toISOString(),
  },
  {
    key: "paused",
    label: "Contract paused",
    value: "false",
    expected: "false",
    updatedAt: new Date().toISOString(),
  },
];

function deviates(param: ContractParameter): boolean {
  return String(param.value) !== String(param.expected);
}

/**
 * Admin dashboard panel for monitoring on-chain contract parameters against
 * their expected/governance-approved values, so drift (misconfiguration,
 * stale oracle thresholds, accidental pause flips) is caught visually
 * instead of only discovered downstream.
 */
export function ContractParameterDashboard() {
  const [parameters, setParameters] = React.useState<ContractParameter[]>(
    MOCK_PARAMETERS
  );
  const [lastRefreshed, setLastRefreshed] = React.useState<Date>(new Date());
  const [refreshing, setRefreshing] = React.useState(false);

  const driftCount = parameters.filter(deviates).length;

  async function handleRefresh() {
    setRefreshing(true);
    // Placeholder for a real on-chain parameter fetch (contract read call).
    await new Promise((r) => setTimeout(r, 600));
    setParameters(MOCK_PARAMETERS);
    setLastRefreshed(new Date());
    setRefreshing(false);
  }

  return (
    <section aria-labelledby="contract-param-heading" className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 id="contract-param-heading" className="text-lg font-semibold">
            Contract parameter monitoring
          </h1>
          <p className="text-sm text-muted-foreground">
            Last refreshed{" "}
            <time dateTime={lastRefreshed.toISOString()}>
              {lastRefreshed.toLocaleTimeString()}
            </time>
          </p>
        </div>
        <Button
          variant="outline"
          onClick={handleRefresh}
          disabled={refreshing}
          aria-label="Refresh contract parameters"
        >
          <RefreshCw className={cn("mr-2 h-4 w-4", refreshing && "animate-spin")} />
          {refreshing ? "Refreshing…" : "Refresh"}
        </Button>
      </div>

      {driftCount > 0 && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-600 dark:text-amber-400"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {driftCount} parameter{driftCount > 1 ? "s" : ""} deviate from the
          expected governance value.
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {parameters.map((param) => {
          const drift = deviates(param);
          return (
            <Card
              key={param.key}
              className={cn(drift && "border-amber-500/50")}
              data-testid={`contract-param-${param.key}`}
            >
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <span className="text-sm font-medium">{param.label}</span>
                {drift ? (
                  <AlertTriangle className="h-4 w-4 text-amber-500" aria-label="Deviates from expected value" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-green-500" aria-label="Matches expected value" />
                )}
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold tabular-nums">
                  {param.value}
                  {param.unit ? ` ${param.unit}` : ""}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Expected: {param.expected}
                  {param.unit ? ` ${param.unit}` : ""}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
