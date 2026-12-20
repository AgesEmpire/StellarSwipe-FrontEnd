/**
 * avatarStore.ts
 *
 * In-memory avatar storage for the front-end demo, keyed by session identity.
 * Mirrors the other route-level stores in this app. Replace with object
 * storage (S3/R2) and a DB row per user before production: this store is
 * per-process and lost on restart.
 */

import type { AvatarContentType } from "./avatarUpload";

interface StoredAvatar {
  userId: string;
  contentType: AvatarContentType;
  bytes: Uint8Array;
}

const avatarsById = new Map<string, StoredAvatar>();
const avatarIdByUser = new Map<string, string>();

/** Returns the id of the user's current avatar, or null if none is set. */
export function getCurrentAvatarId(userId: string): string | null {
  return avatarIdByUser.get(userId) ?? null;
}

export function getAvatar(id: string): StoredAvatar | null {
  return avatarsById.get(id) ?? null;
}

/**
 * Stores a new avatar for the user and removes their previous one so the
 * store does not grow with every upload. Returns the new avatar id.
 */
export function saveAvatar(
  userId: string,
  contentType: AvatarContentType,
  bytes: Uint8Array
): string {
  const previousId = avatarIdByUser.get(userId);
  if (previousId) avatarsById.delete(previousId);

  const id = crypto.randomUUID();
  avatarsById.set(id, { userId, contentType, bytes });
  avatarIdByUser.set(userId, id);
  return id;
}
