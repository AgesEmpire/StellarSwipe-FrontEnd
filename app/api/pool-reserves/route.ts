import { NextRequest, NextResponse } from "next/server";

/**
 * Pool reserve snapshot endpoint (#1211).
 *
 * Returns the current reserves for a trading pair so the client can poll it
 * for near real-time updates without needing a persistent connection.
 * Query: ?pair=XLM-USDC
 */
export async function GET(request: NextRequest) {
  const pair = request.nextUrl.searchParams.get("pair");
  if (!pair) {
    return NextResponse.json(
      { error: "Missing required 'pair' query parameter." },
      { status: 400 }
    );
  }

  // Deterministic-but-drifting mock reserves, seeded from the pair name and
  // the current time, so repeated polls show gradual, believable movement
  // until a real liquidity-pool data source is wired in.
  let seed = 0;
  for (let i = 0; i < pair.length; i += 1) {
    seed = (seed * 31 + pair.charCodeAt(i)) % 100000;
  }
  const tick = Math.floor(Date.now() / 5000);
  const wobble = Math.sin((seed + tick) / 9) * 0.015;

  const baseReserve = 1_000_000 + (seed % 50_000);
  const quoteReserve = 94_000 + (seed % 5_000);

  const reserveA = Math.max(0, baseReserve * (1 + wobble));
  const reserveB = Math.max(0, quoteReserve * (1 - wobble));

  return NextResponse.json({
    pair,
    reserveA,
    reserveB,
    price: reserveB > 0 ? reserveA / reserveB : null,
    updatedAt: new Date().toISOString(),
  });
}
