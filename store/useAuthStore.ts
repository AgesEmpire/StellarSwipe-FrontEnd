import { create } from "zustand";

export interface AuthUser {
  /** Stellar public key the user authenticated with (StrKey). */
  publicKey: string;
}

interface AuthState {
  /** Authenticated user, or null when signed out. */
  user: AuthUser | null;
  /** True while a sign-in or sign-out request is in flight. */
  isAuthenticating: boolean;
  setUser: (user: AuthUser | null) => void;
  setAuthenticating: (value: boolean) => void;
  /** Clear the authenticated user. */
  signOut: () => void;
}

/**
 * Client-side mirror of the authenticated session. Not persisted: the httpOnly
 * `session` cookie set by `/api/auth` is the source of truth, so the user must
 * be re-established on each page load rather than trusted from localStorage.
 */
export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  isAuthenticating: false,

  setUser: (user) => set({ user }),

  setAuthenticating: (value) => set({ isAuthenticating: value }),

  signOut: () => set({ user: null, isAuthenticating: false }),
}));
