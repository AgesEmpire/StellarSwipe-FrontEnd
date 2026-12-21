import { create } from "zustand";

export interface Match {
  id: string;
  /** Signal the user matched with. */
  signalId: string;
  asset: string;
  signal: "BUY" | "SELL";
  /** ISO 8601 timestamp of when the match was recorded. */
  matchedAt: string;
}

interface MatchState {
  matches: Match[];
  /** Replace the full match list (e.g. after a fetch). */
  setMatches: (matches: Match[]) => void;
  /** Add a match; ignored if a match with the same id already exists. */
  addMatch: (match: Match) => void;
  /** Remove a match by id. */
  removeMatch: (id: string) => void;
  clearMatches: () => void;
}

export const useMatchStore = create<MatchState>()((set) => ({
  matches: [],

  setMatches: (matches) => set({ matches }),

  addMatch: (match) =>
    set((state) =>
      state.matches.some((m) => m.id === match.id)
        ? state
        : { matches: [match, ...state.matches] }
    ),

  removeMatch: (id) =>
    set((state) => ({ matches: state.matches.filter((m) => m.id !== id) })),

  clearMatches: () => set({ matches: [] }),
}));
