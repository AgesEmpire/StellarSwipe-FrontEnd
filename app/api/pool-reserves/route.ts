import { NextRequest, NextResponse } from "next/server";

/**
 * Pool reserve snapshot endpoint (#1211).
 *
 * Returns the current reserves for a trading pair so the client can poll it
 * for near real-time updates without needing a persistent connection.
 * Query: ?pair=XLM-USDC
 *
 * Also supports the analytics dashboard (#1191):
 * - ?range=1D|7D|30D returns a price history series for the pair.
 * - ?list=true returns the available pools for the pool selector.
 */
const RANGE_POINTS: Record<string, number> = {
  "1D": 24,
  "7D": 7 * 24,
  "30D": 30 * 24,
};

function seedFor(value: string): number {
  let seed = 0;
  for (let i = 0; i < value.length; i += 1) {
    seed = (seed * 31 + value.charCodeAt(i)) % 100000;
  }
  return seed;
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;

  if (params.get("list") === "true") {
    return NextResponse.json({
      pools: ["XLM-USDC", "XLM-BTC", "AQUA-XLM", "yXLM-USDC"],
    });
  }

  const pair = params.get("pair");
  if (!pair) {
    return NextResponse.json(
      { error: "Missing required 'pair' query parameter." },
      { status: 400 }
    );
  }

  // Deterministic-but-drifting mock reserves, seeded from the pair name and
  // the current time, so repeated polls show gradual, believable movement
  // until a real liquidity-pool data source is wired in.
  const seed = seedFor(pair);
  const tick = Math.floor(Date.now() / 5000);
  const wobble = Math.sin((seed + tick) / 9) * 0.015;

  const baseReserve = 1_000_000 + (seed % 50_000);
  const quoteReserve = 94_000 + (seed % 5_000);

  const reserveA = Math.max(0, baseReserve * (1 + wobble));
  const reserveB = Math.max(0, quoteReserve * (1 - wobble));
  const price = reserveB > 0 ? reserveA / reserveB : null;

  const range = params.get("range");
  if (range) {
    const points = RANGE_POINTS[range.toUpperCase()];
    if (!points) {
      return NextResponse.json(
        { error: "Invalid 'range'. Use 1D, 7D, or 30D." },
        { status: 400 }
      );
    }

    const now = Date.now();
    const stepMs = (points === 24 ? 60 * 60 * 1000 : 60 * 60 * 1000);
    const basePrice = price ?? 1;
    const history = Array.from({ length: points }, (_, i) => {
      const t = now - (points - 1 - i) * stepMs;
      const drift = Math.sin((seed + i) / 7) * 0.02 + Math.cos((seed + i) / 13) * 0.01;
      return {
        timestamp: new Date(t).toISOString(),
        price: Math.max(0, basePrice * (1 + drift)),
      };
    });

    return NextResponse.json({
      pair,
      range: range.toUpperCase(),
      history,
      updatedAt: new Date().toISOString(),
    });
  }

  return NextResponse.json({
    pair,
    reserveA,
    reserveB,
    price,
    updatedAt: new Date().toISOString(),
  });
}
