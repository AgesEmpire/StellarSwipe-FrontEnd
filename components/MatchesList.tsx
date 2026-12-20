"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AvatarImage } from "@/components/AvatarImage";
import { fetchMatches, matchThreadHref, type Match } from "@/lib/matches";

function MatchRow({ match }: { match: Match }) {
  return (
    <li>
      <Link
        href={matchThreadHref(match.id)}
        className="flex items-center gap-3 rounded-2xl px-3 py-3 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <AvatarImage src={match.avatarUrl} name={match.name} size={44} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{match.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {match.lastMessage ?? "No messages yet"}
          </p>
        </div>
      </Link>
    </li>
  );
}

/** Scrollable list of the user's matches. Each row opens the chat thread. */
export function MatchesList() {
  const { data: matches, isLoading, isError } = useQuery({
    queryKey: ["matches"],
    queryFn: fetchMatches,
  });

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading matches…</p>;
  }

  if (isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        Couldn&apos;t load your matches. Please try again.
      </p>
    );
  }

  if (!matches || matches.length === 0) {
    return <p className="text-sm text-muted-foreground">No matches yet.</p>;
  }

  return (
    <ul className="max-h-[70vh] space-y-1 overflow-y-auto" aria-label="Matches">
      {matches.map((match) => (
        <MatchRow key={match.id} match={match} />
      ))}
    </ul>
  );
}
