"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export interface PricePoint {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

type ChartView = "line" | "candlestick";
type TimeRange = "1H" | "1D" | "1W" | "1M";

const TIME_RANGES: { label: TimeRange; ms: number }[] = [
  { label: "1H", ms: 60 * 60 * 1000 },
  { label: "1D", ms: 24 * 60 * 60 * 1000 },
  { label: "1W", ms: 7 * 24 * 60 * 60 * 1000 },
  { label: "1M", ms: 30 * 24 * 60 * 60 * 1000 },
];

const CHART_WIDTH = 640;
const CHART_HEIGHT = 260;
const PADDING = { top: 16, right: 16, bottom: 28, left: 56 };

function formatPrice(value: number): string {
  if (!Number.isFinite(value)) return "-";
  if (Math.abs(value) >= 1000) return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
  if (Math.abs(value) >= 1) return value.toFixed(4);
  return value.toPrecision(4);
}

function formatTime(time: number, range: TimeRange): string {
  const date = new Date(time);
  if (range === "1H" || range === "1D") {
    return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/**
 * Generates deterministic OHLC history for a token pair when no external
 * price feed is supplied. The series is seeded by the pair so switching
 * pairs produces a visibly different chart.
 */
function generateSeries(pair: string, range: TimeRange): PricePoint[] {
  const rangeMs = TIME_RANGES.find((r) => r.label === range)?.ms ?? TIME_RANGES[1].ms;
  const now = Date.now();
  const points = 48;
  const step = rangeMs / points;

  let seed = 0;
  for (let i = 0; i < pair.length; i++) {
    seed = (seed * 31 + pair.charCodeAt(i)) >>> 0;
  }
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  let price = 1 + rand() * 50;
  const series: PricePoint[] = [];
  for (let i = 0; i < points; i++) {
    const open = price;
    const drift = (rand() - 0.5) * 0.04;
    const close = Math.max(0.0001, open * (1 + drift));
    const high = Math.max(open, close) * (1 + rand() * 0.015);
    const low = Math.min(open, close) * (1 - rand() * 0.015);
    series.push({ time: now - rangeMs + step * (i + 1), open, high, low, close });
    price = close;
  }
  return series;
}

export interface PriceChartProps {
  /** Base token symbol, e.g. "ETH". */
  baseToken: string;
  /** Quote token symbol, e.g. "USDC". */
  quoteToken: string;
  /** Optional externally supplied OHLC data. */
  data?: PricePoint[];
}

export default function PriceChart({ baseToken, quoteToken, data }: PriceChartProps) {
  const [view, setView] = useState<ChartView>("line");
  const [range, setRange] = useState<TimeRange>("1D");
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const pair = `${baseToken}/${quoteToken}`;

  const series = useMemo(() => {
    if (data && data.length > 0) return data;
    return generateSeries(pair, range);
  }, [data, pair, range]);

  useEffect(() => {
    setHoverIndex(null);
  }, [pair, range, view]);

  const { minPrice, maxPrice } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const p of series) {
      min = Math.min(min, p.low);
      max = Math.max(max, p.high);
    }
    if (!Number.isFinite(min) || !Number.isFinite(max)) return { minPrice: 0, maxPrice: 1 };
    if (min === max) return { minPrice: min * 0.99, maxPrice: max * 1.01 };
    return { minPrice: min, maxPrice: max };
  }, [series]);

  const plotWidth = CHART_WIDTH - PADDING.left - PADDING.right;
  const plotHeight = CHART_HEIGHT - PADDING.top - PADDING.bottom;

  const xFor = (index: number) =>
    PADDING.left + (series.length <= 1 ? 0 : (index / (series.length - 1)) * plotWidth);
  const yFor = (price: number) =>
    PADDING.top + plotHeight - ((price - minPrice) / (maxPrice - minPrice)) * plotHeight;

  const linePath = useMemo(() => {
    if (series.length === 0) return "";
    return series
      .map((p, i) => `${i === 0 ? "M" : "L"}${xFor(i).toFixed(2)},${yFor(p.close).toFixed(2)}`)
      .join(" ");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series, minPrice, maxPrice]);

  const handleMouseMove = (event: React.MouseEvent<SVGSVGElement>) => {
    if (series.length === 0) return;
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const scaleX = CHART_WIDTH / rect.width;
    const x = (event.clientX - rect.left) * scaleX;
    const relative = (x - PADDING.left) / plotWidth;
    const index = Math.round(relative * (series.length - 1));
    setHoverIndex(Math.max(0, Math.min(series.length - 1, index)));
  };

  const hovered = hoverIndex !== null ? series[hoverIndex] : null;
  const candleWidth = Math.max(2, (plotWidth / Math.max(series.length, 1)) * 0.6);

  const yTicks = useMemo(() => {
    const ticks: number[] = [];
    const count = 4;
    for (let i = 0; i <= count; i++) {
      ticks.push(minPrice + ((maxPrice - minPrice) * i) / count);
    }
    return ticks;
  }, [minPrice, maxPrice]);

  return (
    <div className="rounded-xl border border-white/10 bg-black/40 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-medium text-white">
          {pair} Price
        </div>
        <div className="flex items-center gap-2">
          <div className="flex overflow-hidden rounded-lg border border-white/10">
            {(["line", "candlestick"] as ChartView[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={`px-3 py-1 text-xs capitalize transition-colors ${
                  view === v ? "bg-white/15 text-white" : "text-white/60 hover:text-white"
                }`}
              >
                {v === "line" ? "Line" : "Candles"}
              </button>
            ))}
          </div>
          <div className="flex overflow-hidden rounded-lg border border-white/10">
            {TIME_RANGES.map((r) => (
              <button
                key={r.label}
                type="button"
                onClick={() => setRange(r.label)}
                className={`px-2.5 py-1 text-xs transition-colors ${
                  range === r.label ? "bg-white/15 text-white" : "text-white/60 hover:text-white"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          className="h-64 w-full"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIndex(null)}
          role="img"
          aria-label={`${pair} price chart`}
        >
          {yTicks.map((tick, i) => (
            <g key={i}>
              <line
                x1={PADDING.left}
                x2={CHART_WIDTH - PADDING.right}
                y1={yFor(tick)}
                y2={yFor(tick)}
                stroke="rgba(255,255,255,0.08)"
                strokeWidth={1}
              />
              <text
                x={PADDING.left - 8}
                y={yFor(tick) + 4}
                textAnchor="end"
                fontSize={10}
                fill="rgba(255,255,255,0.5)"
              >
                {formatPrice(tick)}
              </text>
            </g>
          ))}

          {view === "line" ? (
            <path d={linePath} fill="none" stroke="#4ade80" strokeWidth={2} />
          ) : (
            series.map((p, i) => {
              const up = p.close >= p.open;
              const color = up ? "#4ade80" : "#f87171";
              const x = xFor(i);
              const bodyTop = yFor(Math.max(p.open, p.close));
              const bodyBottom = yFor(Math.min(p.open, p.close));
              return (
                <g key={i}>
                  <line
                    x1={x}
                    x2={x}
                    y1={yFor(p.high)}
                    y2={yFor(p.low)}
                    stroke={color}
                    strokeWidth={1}
                  />
                  <rect
                    x={x - candleWidth / 2}
                    y={bodyTop}
                    width={candleWidth}
                    height={Math.max(1, bodyBottom - bodyTop)}
                    fill={color}
                  />
                </g>
              );
            })
          )}

          {hovered && hoverIndex !== null && (
            <line
              x1={xFor(hoverIndex)}
              x2={xFor(hoverIndex)}
              y1={PADDING.top}
              y2={CHART_HEIGHT - PADDING.bottom}
              stroke="rgba(255,255,255,0.25)"
              strokeDasharray="4 4"
            />
          )}

          {series.length > 0 && (
            <>
              <text
                x={PADDING.left}
                y={CHART_HEIGHT - 8}
                fontSize={10}
                fill="rgba(255,255,255,0.5)"
              >
                {formatTime(series[0].time, range)}
              </text>
              <text
                x={CHART_WIDTH - PADDING.right}
                y={CHART_HEIGHT - 8}
                textAnchor="end"
                fontSize={10}
                fill="rgba(255,255,255,0.5)"
              >
                {formatTime(series[series.length - 1].time, range)}
              </text>
            </>
          )}
        </svg>

        {hovered && (
          <div
            className="pointer-events-none absolute top-2 rounded-lg border border-white/10 bg-black/80 px-3 py-2 text-xs text-white shadow-lg"
            style={{
              left: hoverIndex !== null ? `${(xFor(hoverIndex) / CHART_WIDTH) * 100}%` : 0,
              transform: "translateX(-50%)",
            }}
          >
            <div className="mb-1 text-white/60">{formatTime(hovered.time, range)}</div>
            {view === "candlestick" ? (
              <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
                <span className="text-white/60">O</span>
                <span>{formatPrice(hovered.open)}</span>
                <span className="text-white/60">H</span>
                <span>{formatPrice(hovered.high)}</span>
                <span className="text-white/60">L</span>
                <span>{formatPrice(hovered.low)}</span>
                <span className="text-white/60">C</span>
                <span>{formatPrice(hovered.close)}</span>
              </div>
            ) : (
              <div>{formatPrice(hovered.close)}</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
