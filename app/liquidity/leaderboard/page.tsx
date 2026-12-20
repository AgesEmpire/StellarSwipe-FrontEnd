"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

interface PoolStat {
  id: string;
  pair: string;
  tvlUsd: number;
  volume24hUsd: number;
  apyPercent: number;
}

const POOLS: PoolStat[] = [
  { id: "usdc-eth", pair: "USDC / ETH", tvlUsd: 4_250_000, volume24hUsd: 812_000, apyPercent: 18.4 },
  { id: "xlm-usdc", pair: "XLM / USDC", tvlUsd: 1_980_000, volume24hUsd: 540_000, apyPercent: 24.1 },
  { id: "btc-usdc", pair: "BTC / USDC", tvlUsd: 6_120_000, volume24hUsd: 1_340_000, apyPercent: 9.7 },
  { id: "xlm-eth", pair: "XLM / ETH", tvlUsd: 760_000, volume24hUsd: 95_000, apyPercent: 31.6 },
  { id: "usdc-aqua", pair: "USDC / AQUA", tvlUsd: 210_000, volume24hUsd: 42_000, apyPercent: 46.8 },
];

type SortKey = "tvlUsd" | "volume24hUsd" | "apyPercent";

function formatUsd(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  return `$${value.toFixed(0)}`;
}

export default function LiquidityLeaderboardPage() {
  const [sortKey, setSortKey] = useState<SortKey>("tvlUsd");

  const ranked = useMemo(
    () => [...POOLS].sort((a, b) => b[sortKey] - a[sortKey]),
    [sortKey],
  );

  const columns: { key: SortKey; label: string }[] = [
    { key: "tvlUsd", label: "TVL" },
    { key: "volume24hUsd", label: "24h Volume" },
    { key: "apyPercent", label: "APY" },
  ];

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Liquidity Pool Leaderboard</h1>
        <Link href="/liquidity" className="text-sm text-primary underline">
          Back to pool
        </Link>
      </div>

      <div className="mb-4 flex gap-2" role="group" aria-label="Sort pools by">
        {columns.map((col) => (
          <button
            key={col.key}
            type="button"
            onClick={() => setSortKey(col.key)}
            aria-pressed={sortKey === col.key}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              sortKey === col.key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border hover:bg-muted"
            }`}
          >
            Sort by {col.label}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2">#</th>
              <th className="px-3 py-2">Pool</th>
              <th className="px-3 py-2">TVL</th>
              <th className="px-3 py-2">24h Volume</th>
              <th className="px-3 py-2">APY</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map((pool, idx) => (
              <tr key={pool.id} className="border-t border-border">
                <td className="px-3 py-2 font-medium text-muted-foreground">{idx + 1}</td>
                <td className="px-3 py-2 font-medium">{pool.pair}</td>
                <td className="px-3 py-2">{formatUsd(pool.tvlUsd)}</td>
                <td className="px-3 py-2">{formatUsd(pool.volume24hUsd)}</td>
                <td className="px-3 py-2 text-green-600 dark:text-green-400">
                  {pool.apyPercent.toFixed(1)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
