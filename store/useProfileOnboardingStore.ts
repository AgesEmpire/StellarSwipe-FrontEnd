import { create } from "zustand";
import { persist } from "zustand/middleware";

export const PROFILE_BIO_MIN_LENGTH = 10;
export const PROFILE_BIO_MAX_LENGTH = 160;
export const PROFILE_MAX_INTERESTS = 5;
export const PROFILE_INTERESTS = [
  "Forex",
  "Crypto",
  "Stocks",
  "Commodities",
  "Indices",
  "DeFi",
  "Macro",
  "Swing trading",
] as const;

export const PROFILE_ONBOARDING_TOTAL_STEPS = 3;

interface ProfileOnboardingState {
  bio: string;
  interests: string[];
  completed: boolean;
  _hasHydrated: boolean;
  setHasHydrated: (hydrated: boolean) => void;
  setBio: (bio: string) => void;
  toggleInterest: (interest: string) => void;
  setCompleted: () => void;
}

export const useProfileOnboardingStore = create<ProfileOnboardingState>()(
  persist(
    (set, get) => ({
      bio: "",
      interests: [],
      completed: false,
      _hasHydrated: false,
      setHasHydrated: (hydrated) => set({ _hasHydrated: hydrated }),
      setBio: (bio) => set({ bio }),
      toggleInterest: (interest) => {
        const current = get().interests;
        if (current.includes(interest)) {
          set({ interests: current.filter((i) => i !== interest) });
        } else if (current.length < PROFILE_MAX_INTERESTS) {
          set({ interests: [...current, interest] });
        }
      },
      setCompleted: () => set({ completed: true }),
    }),
    {
      // Photo is intentionally not persisted: there is no upload backend yet,
      // and a data URL would risk exceeding localStorage quota.
      name: "stellar-profile-onboarding",
      partialize: (state) => ({
        bio: state.bio,
        interests: state.interests,
        completed: state.completed,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);

/** Returns `true` once localStorage has been read and state is stable. */
export const useProfileOnboardingHydrated = () =>
  useProfileOnboardingStore((s) => s._hasHydrated);
