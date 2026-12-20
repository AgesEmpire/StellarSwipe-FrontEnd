/**
 * Matches list data layer.
 *
 * No matches/messaging backend exists in this repo yet, so the server-side
 * source below returns placeholder data. Replace `listMatchesForUser` with a
 * real query once the matches service is available (TECH DEBT).
 */

export interface Match {
  id: string;
  name: string;
  avatarUrl?: string | null;
  lastMessage?: string | null;
  lastMessageAt?: string | null;
}

export interface MatchesResponse {
  matches: Match[];
}

const PLACEHOLDER_MATCHES: Match[] = [
  {
    id: "match-1",
    name: "Ada Lovelace",
    avatarUrl: null,
    lastMessage: "Sounds good, let's trade at the open.",
    lastMessageAt: "2026-12-19T14:32:00.000Z",
  },
  {
    id: "match-2",
    name: "Satoshi Nakamoto",
    avatarUrl: null,
    lastMessage: null,
    lastMessageAt: null,
  },
  {
    id: "match-3",
    name: "Grace Hopper",
    avatarUrl: null,
    lastMessage: "Thanks for the signal recap!",
    lastMessageAt: "2026-12-18T09:05:00.000Z",
  },
];

/**
 * Returns the matches list. Placeholder until a backend exists.
 *
 * TODO: scope to the verified session user and require auth before shipping
 * real match data; the client does not yet send any user identity.
 */
export function listMatches(): Match[] {
  return PLACEHOLDER_MATCHES.map((match) => ({ ...match }));
}

/** Client-side fetch for `GET /api/matches`. Throws on non-2xx responses. */
export async function fetchMatches(): Promise<Match[]> {
  const res = await fetch("/api/matches", {
    headers: { Accept: "application/json" },
  });

  if (!res.ok) {
    throw new Error(`Failed to load matches (${res.status})`);
  }

  const body = (await res.json()) as MatchesResponse;
  return body.matches;
}

/** Href for a match's chat thread. */
export function matchThreadHref(matchId: string): string {
  return `/chat/${encodeURIComponent(matchId)}`;
}
