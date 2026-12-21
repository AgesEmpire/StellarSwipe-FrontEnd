"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type TimeRange = "1H" | "1D" | "1W" | "1M";
type ChartView = "line" | "candlestick";

interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

interface SwapCardProps {
  tokenIn?: string;
  tokenOut?: string;
}

const TIME_RANGES: TimeRange[] = ["1H", "1D", "1W", "1M"];
const RANGE_MS: Record<TimeRange, number> = {
  "1H": 60 * 60 * 1000,
  "1D": 24 * 60 * 60 * 1000,
  "1W": 7 * 24 * 60 * 60 * 1000,
  "1M": 30 * 24 * 60 * 60 * 1000,
};
const CANDLE_COUNT = 48;

function seededRandom(seed: number): () => number {
  let state = seed % 2147483647;
  if (state <= 0) state += 2147483646;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

function hashPair(pair: string): number {
  let hash = 0;
  for (let i = 0; i < pair.length; i++) {
    hash = (hash << 5) - hash + pair.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) + 1;
}

function generateCandles(pair: string, range: TimeRange): Candle[] {
  const rand = seededRandom(hashPair(pair + range));
  const now = Date.now();
  const span = RANGE_MS[range];
  const step = span / CANDLE_COUNT;
  const basePrice = 0.5 + rand() * 50;
  const volatility = 0.01 + rand() * 0.03;

  const candles: Candle[] = [];
  let price = basePrice;

  for (let i = 0; i < CANDLE_COUNT; i++) {
    const open = price;
    const drift = (rand() - 0.5) * 2 * volatility * open;
    const close = Math.max(open + drift, open * 0.5);
    const wickUp = rand() * volatility * open;
    const wickDown = rand() * volatility * open;
    const high = Math.max(open, close) + wickUp;
    const low = Math.max(Math.min(open, close) - wickDown, 0.0001);

    candles.push({
      time: now - span + step * (i + 1),
      open,
      high,
      low,
      close,
    });
    price = close;
  }

  return candles;
}

function formatPrice(value: number): string {
  if (value >= 1000) return value.toFixed(2);
  if (value >= 1) return value.toFixed(4);
  return value.toFixed(6);
}

function formatTime(time: number, range: TimeRange): string {
  const date = new Date(time);
  if (range === "1H" || range === "1D") {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export default function SwapCard({ tokenIn = "ETH", tokenOut = "USDC" }: SwapCardProps) {
  const [view, setView] = useState<ChartView>("line");
  const [range, setRange] = useState<TimeRange>("1D");
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const chartRef = useRef<SVGSVGElement | null>(null);

  const pair = `${tokenIn}/${tokenOut}`;
  const candles = useMemo(() => generateCandles(pair, range), [pair, range]);

  useEffect(() => {
    setHoverIndex(null);
  }, [pair, range, view]);

  const width = 640;
  const height = 260;
  const padding = { top: 16, right: 16, bottom: 28, left: 56 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;

  const { minPrice, maxPrice } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const c of candles) {
      if (c.low < min) min = c.low;
      if (c.high > max) max = c.high;
    }
    if (!isFinite(min) || !isFinite(max) || min === max) {
      min = min === Infinity ? 0 : min * 0.99;
      max = max === -Infinity ? 1 : max * 1.01;
    }
    const pad = (max - min) * 0.05;
    return { minPrice: min - pad, maxPrice: max + pad };
  }, [candles]);

  const priceToY = (price: number) =>
    padding.top + plotHeight - ((price - minPrice) / (maxPrice - minPrice)) * plotHeight;

  const indexToX = (index: number) => {
    const slot = plotWidth / candles.length;
    return padding.left + slot * index + slot / 2;
  };

  const linePath = useMemo(() => {
    return candles
      .map((c, i) => `${i === 0 ? "M" : "L"} ${indexToX(i).toFixed(2)} ${priceToY(c.close).toFixed(2)}`)
      .join(" ");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candles, minPrice, maxPrice]);

  const handleMouseMove = (event: React.MouseEvent<SVGSVGElement>) => {
    const svg = chartRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * width;
    const relative = (x - padding.left) / plotWidth;
    const index = Math.floor(relative * candles.length);
    if (index >= 0 && index < candles.length) {
      setHoverIndex(index);
    } else {
      setHoverIndex(null);
    }
  };

  const hovered = hoverIndex !== null ? candles[hoverIndex] : null;
  const slotWidth = plotWidth / candles.length;
  const candleWidth = Math.max(slotWidth * 0.6, 1);

  const yTicks = useMemo(() => {
    const ticks: number[] = [];
    for (let i = 0; i <= 4; i++) {
      ticks.push(minPrice + ((maxPrice - minPrice) * i) / 4);
    }
    return ticks;
  }, [minPrice, maxPrice]);

  return (
    <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {pair} Price
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {hovered ? formatPrice(hovered.close) : formatPrice(candles[candles.length - 1]?.close ?? 0)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
            {(["line", "candlestick"] as ChartView[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                  view === v
                    ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                }`}
              >
                {v === "line" ? "Line" : "Candles"}
              </button>
            ))}
          </div>
          <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
            {TIME_RANGES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                  range === r
                    ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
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
          ref={chartRef}
          viewBox={`0 0 ${width} ${height}`}
          className="h-64 w-full"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIndex(null)}
          role="img"
          aria-label={`${pair} price chart`}
        >
          {yTicks.map((tick, i) => (
            <g key={i}>
              <line
                x1={padding.left}
                x2={width - padding.right}
                y1={priceToY(tick)}
                y2={priceToY(tick)}
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-700"
                strokeDasharray="3 3"
              />
              <text
                x={padding.left - 8}
                y={priceToY(tick) + 4}
                textAnchor="end"
                className="fill-slate-500 text-[10px] dark:fill-slate-400"
              >
                {formatPrice(tick)}
              </text>
            </g>
          ))}

          {view === "line" ? (
            <path
              d={linePath}
              fill="none"
              stroke="currentColor"
              className="text-blue-500"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ) : (
            candles.map((c, i) => {
              const x = indexToX(i);
              const up = c.close >= c.open;
              const color = up ? "#16a34a" : "#dc2626";
              const bodyTop = priceToY(Math.max(c.open, c.close));
              const bodyBottom = priceToY(Math.min(c.open, c.close));
              const bodyHeight = Math.max(bodyBottom - bodyTop, 1);
              return (
                <g key={c.time}>
                  <line
                    x1={x}
                    x2={x}
                    y1={priceToY(c.high)}
                    y2={priceToY(c.low)}
                    stroke={color}
                    strokeWidth={1}
                  />
                  <rect
                    x={x - candleWidth / 2}
                    y={bodyTop}
                    width={candleWidth}
                    height={bodyHeight}
                    fill={color}
                  />
                </g>
              );
            })
          )}

          {hoverIndex !== null && hovered && (
            <line
              x1={indexToX(hoverIndex)}
              x2={indexToX(hoverIndex)}
              y1={padding.top}
              y2={padding.top + plotHeight}
              stroke="currentColor"
              className="text-slate-400"
              strokeDasharray="3 3"
            />
          )}

          {[0, Math.floor(candles.length / 2), candles.length - 1].map((i) => (
            <text
              key={i}
              x={indexToX(i)}
              y={height - 8}
              textAnchor="middle"
              className="fill-slate-500 text-[10px] dark:fill-slate-400"
            >
              {formatTime(candles[i].time, range)}
            </text>
          ))}
        </svg>

        {hoverIndex !== null && hovered && (
          <div
            className="pointer-events-none absolute top-2 rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-md dark:border-slate-700 dark:bg-slate-800/95"
            style={{
              left: `${(indexToX(hoverIndex) / width) * 100}%`,
              transform: indexToX(hoverIndex) > width * 0.7 ? "translateX(-105%)" : "translateX(8px)",
            }}
          >
            <div className="mb-1 font-medium text-slate-700 dark:text-slate-200">
              {formatTime(hovered.time, range)}
            </div>
            {view === "candlestick" ? (
              <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-slate-600 dark:text-slate-300">
                <span>O: {formatPrice(hovered.open)}</span>
                <span>H: {formatPrice(hovered.high)}</span>
                <span>L: {formatPrice(hovered.low)}</span>
                <span>C: {formatPrice(hovered.close)}</span>
              </div>
            ) : (
              <div className="text-slate-600 dark:text-slate-300">
                Price: {formatPrice(hovered.close)}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
