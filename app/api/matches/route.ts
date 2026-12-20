import { NextResponse } from "next/server";
import { listMatches, type MatchesResponse } from "@/lib/matches";

/**
 * GET /api/matches
 * Lists the current matches. Placeholder data until the matches service exists.
 */
export async function GET() {
  const body: MatchesResponse = { matches: listMatches() };

  return NextResponse.json(body, { status: 200 });
}
