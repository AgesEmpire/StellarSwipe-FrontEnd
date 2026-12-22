"use client";

import { useMemo, useState } from "react";
import { SwapCard } from "@/components/SwapCard";
import type { Token } from "@/components/TokenSearchModal";

const TOKENS: Token[] = [
  { symbol: "XLM", name: "Stellar Lumens", address: "native", balance: 1250 },
  {
    symbol: "USDC",
    name: "USD Coin",
    address: "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN",
    balance: 320.5,
  },
  {
    symbol: "AQUA",
    name: "Aquarius",
    address: "GBNZILSTVQZ4R7IKQDGHYGY2QXL5QOFJYQMXPKWRRM5PAV7Y4M67AQUA",
    balance: 9800,
  },
  {
    symbol: "yXLM",
    name: "Ultra Stellar yXLM",
    address: "GARDNV3Q7YGT4AKSDF25LT32YSCCW4EV22Y2TV3I2PU2MMXJTEDL5T55",
    balance: 0,
  },
];

type ChartMode = "line" | "candlestick";
type TimeRange = "1H" | "1D" | "1W" | "1M";

interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

const TIME_RANGES: TimeRange[] = ["1H", "1D", "1W", "1M"];
const RANGE_POINTS: Record<TimeRange, number> = {
  "1H": 12,
  "1D": 24,
  "1W": 28,
  "1M": 30,
};

function hashPair(pair: string): number {
  let h = 2166136261;
  for (let i = 0; i < pair.length; i++) {
    h ^= pair.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function generateCandles(pair: string, range: TimeRange): Candle[] {
  const count = RANGE_POINTS[range];
  let seed = hashPair(`${pair}:${range}`);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const base = 0.1 + (hashPair(pair) % 1000) / 1000;
  let price = base;
  const now = Date.now();
  const step = (24 * 60 * 60 * 1000) / count;
  const candles: Candle[] = [];
  for (let i = 0; i < count; i++) {
    const open = price;
    const drift = (rand() - 0.5) * base * 0.08;
    const close = Math.max(0.0001, open + drift);
    const high = Math.max(open, close) + rand() * base * 0.03;
    const low = Math.min(open, close) - rand() * base * 0.03;
    candles.push({
      time: now - (count - 1 - i) * step,
      open,
      high,
      low: Math.max(0.0001, low),
      close,
    });
    price = close;
  }
  return candles;
}

function PriceChart({ pair }: { pair: string }) {
  const [mode, setMode] = useState<ChartMode>("line");
  const [range, setRange] = useState<TimeRange>("1D");
  const [hovered, setHovered] = useState<number | null>(null);

  const candles = useMemo(() => generateCandles(pair, range), [pair, range]);

  const width = 640;
  const height = 260;
  const padding = 16;
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const max = Math.max(...highs);
  const min = Math.min(...lows);
  const span = max - min || 1;
  const y = (v: number) =>
    padding + ((max - v) / span) * (height - padding * 2);
  const x = (i: number) =>
    padding +
    (candles.length > 1
      ? (i / (candles.length - 1)) * (width - padding * 2)
      : 0);

  const linePath = candles
    .map((c, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(c.close).toFixed(1)}`)
    .join(" ");

  const candleWidth = Math.max(
    2,
    (width - padding * 2) / Math.max(candles.length, 1) - 2
  );

  const active = hovered !== null ? candles[hovered] : null;

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">
          {pair} Price
        </h2>
        <div className="flex items-center gap-2">
          <div className="flex rounded-md border border-border">
            {(["line", "candlestick"] as ChartMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-2 py-1 text-xs capitalize ${
                  mode === m
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <div className="flex rounded-md border border-border">
            {TIME_RANGES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`px-2 py-1 text-xs ${
                  range === r
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-64 w-full"
          onMouseLeave={() => setHovered(null)}
        >
          {mode === "line" ? (
            <path
              d={linePath}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              className="text-primary"
            />
          ) : (
            candles.map((c, i) => {
              const up = c.close >= c.open;
              const color = up ? "#22c55e" : "#ef4444";
              const cx = x(i);
              const top = y(Math.max(c.open, c.close));
              const bottom = y(Math.min(c.open, c.close));
              return (
                <g key={c.time}>
                  <line
                    x1={cx}
                    x2={cx}
                    y1={y(c.high)}
                    y2={y(c.low)}
                    stroke={color}
                    strokeWidth={1}
                  />
                  <rect
                    x={cx - candleWidth / 2}
                    y={top}
                    width={candleWidth}
                    height={Math.max(1, bottom - top)}
                    fill={color}
                  />
                </g>
              );
            })
          )}
          {candles.map((c, i) => (
            <rect
              key={`hit-${c.time}`}
              x={x(i) - candleWidth / 2 - 1}
              y={padding}
              width={candleWidth + 2}
              height={height - padding * 2}
              fill="transparent"
              onMouseEnter={() => setHovered(i)}
            />
          ))}
        </svg>

        {active && (
          <div className="pointer-events-none absolute left-2 top-2 rounded-md border border-border bg-background/95 px-2 py-1 text-xs text-foreground shadow">
            <div className="font-medium">
              {new Date(active.time).toLocaleString()}
            </div>
            {mode === "candlestick" ? (
              <div className="grid grid-cols-2 gap-x-3">
                <span>O: {active.open.toFixed(4)}</span>
                <span>H: {active.high.toFixed(4)}</span>
                <span>L: {active.low.toFixed(4)}</span>
                <span>C: {active.close.toFixed(4)}</span>
              </div>
            ) : (
              <div>Price: {active.close.toFixed(4)}</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function SwapPage() {
  const [pair, setPair] = useState("XLM/USDC");

  return (
    <main className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="mb-6 text-center text-2xl font-bold text-foreground">
        Swap
      </h1>
      <div className="grid gap-6 lg:grid-cols-2">
        <SwapCard tokens={TOKENS} />
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {["XLM/USDC", "XLM/AQUA", "USDC/AQUA", "XLM/yXLM"].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPair(p)}
                className={`rounded-md border border-border px-2 py-1 text-xs ${
                  pair === p
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          <PriceChart pair={pair} />
        </div>
      </div>
    </main>
  );
}
