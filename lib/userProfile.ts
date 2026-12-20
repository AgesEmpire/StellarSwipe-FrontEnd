/**
 * User profile (server-side model).
 *
 * Stores the editable profile fields backing `GET/PUT /api/profile`:
 *
 *  - display name and bio (plain text, length-bounded)
 *  - avatar URL (must be on the allowlisted avatar hosts, see lib/avatarHosts)
 *
 * Stats are derived on read rather than stored, so they cannot drift from the
 * source of truth (currently the provider follow relationships).
 *
 * In-memory for now (same as the notification preferences and provider follow
 * stores). Replace the Map with a database table keyed by userId once
 * persistence is available.
 */

import { isAllowedAvatarUrl } from "@/lib/avatarHosts";
import { listFollowedProviders } from "@/lib/providerFollows";

// ── Types ───────────────────────────────────────────────────────────────────

export interface UserProfileFields {
  /** Null until the user sets one; the UI falls back to a shortened wallet key. */
  displayName: string | null;
  bio: string;
  /** Null when the user uses the initials avatar. */
  avatarUrl: string | null;
}

export interface UserProfileStats {
  followingCount: number;
  /** ISO timestamp of the first profile save; null if the profile was never saved. */
  memberSince: string | null;
}

export interface UserProfile {
  profile: UserProfileFields;
  stats: UserProfileStats;
}

/** Field-level errors keyed by input name, e.g. `displayName`, `avatarUrl`. */
export type ProfileFieldErrors = Record<string, string>;

export type ProfileValidationResult =
  | { ok: true; value: UserProfileFields }
  | { ok: false; fields: ProfileFieldErrors };

// ── Boundaries ──────────────────────────────────────────────────────────────

export const DISPLAY_NAME_MAX_LENGTH = 50;
export const BIO_MAX_LENGTH = 280;

// ── Store ───────────────────────────────────────────────────────────────────

interface StoredProfile {
  fields: UserProfileFields;
  createdAt: string;
}

const profilesByUser = new Map<string, StoredProfile>();

function emptyFields(): UserProfileFields {
  return { displayName: null, bio: "", avatarUrl: null };
}

export function getUserProfile(userId: string): UserProfile {
  const stored = profilesByUser.get(userId);

  return {
    profile: stored ? { ...stored.fields } : emptyFields(),
    stats: {
      followingCount: listFollowedProviders(userId).length,
      memberSince: stored?.createdAt ?? null,
    },
  };
}

export function saveUserProfile(
  userId: string,
  fields: UserProfileFields
): UserProfile {
  const existing = profilesByUser.get(userId);
  profilesByUser.set(userId, {
    fields: { ...fields },
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  });

  return getUserProfile(userId);
}

// ── Validation ──────────────────────────────────────────────────────────────

/**
 * Validates an untrusted PUT body. Unknown top-level fields are ignored, so
 * only the three editable fields are ever persisted. Returns a field-level
 * error map rather than throwing so the UI can highlight the offending input.
 */
export function validateUserProfile(input: unknown): ProfileValidationResult {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, fields: { _form: "Expected a JSON object" } };
  }

  const body = input as Record<string, unknown>;
  const fields: ProfileFieldErrors = {};

  let displayName: string | null = null;
  if (body.displayName !== undefined && body.displayName !== null) {
    if (typeof body.displayName !== "string") {
      fields.displayName = "Display name must be text";
    } else {
      const trimmed = body.displayName.trim();
      if (trimmed.length === 0) {
        displayName = null;
      } else if (trimmed.length > DISPLAY_NAME_MAX_LENGTH) {
        fields.displayName = `Display name must be ${DISPLAY_NAME_MAX_LENGTH} characters or fewer`;
      } else {
        displayName = trimmed;
      }
    }
  }

  let bio = "";
  if (body.bio !== undefined && body.bio !== null) {
    if (typeof body.bio !== "string") {
      fields.bio = "Bio must be text";
    } else if (body.bio.length > BIO_MAX_LENGTH) {
      fields.bio = `Bio must be ${BIO_MAX_LENGTH} characters or fewer`;
    } else {
      bio = body.bio.trim();
    }
  }

  let avatarUrl: string | null = null;
  if (body.avatarUrl !== undefined && body.avatarUrl !== null) {
    if (typeof body.avatarUrl !== "string") {
      fields.avatarUrl = "Avatar URL must be text";
    } else {
      const trimmed = body.avatarUrl.trim();
      if (trimmed.length === 0) {
        avatarUrl = null;
      } else if (trimmed.startsWith("/") || !isAllowedAvatarUrl(trimmed)) {
        // Only absolute https URLs on allowlisted hosts; relative paths would
        // let a user point the avatar at any same-origin asset.
        fields.avatarUrl =
          "Avatar must be an https image URL from an allowed host";
      } else {
        avatarUrl = trimmed;
      }
    }
  }

  if (Object.keys(fields).length > 0) {
    return { ok: false, fields };
  }

  return { ok: true, value: { displayName, bio, avatarUrl } };
}
