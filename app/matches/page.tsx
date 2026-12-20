import type { Metadata } from "next";
import { MatchesList } from "@/components/MatchesList";

export const metadata: Metadata = {
  title: "Matches — StellarSwipe",
  description: "Your matches and their latest messages.",
};

export default function MatchesPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="mb-4 text-xl font-semibold text-foreground">Matches</h1>
      <MatchesList />
    </main>
  );
}
