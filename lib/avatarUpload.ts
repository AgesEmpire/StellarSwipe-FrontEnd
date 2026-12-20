/**
 * Shared avatar upload rules (client and server).
 *
 * Kept free of server-only imports so the client cropper can use the same
 * limits and type list the API enforces.
 */

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

export const AVATAR_ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export type AvatarContentType = (typeof AVATAR_ALLOWED_TYPES)[number];

/**
 * Identifies the image format from its leading magic bytes. Never trust the
 * client-supplied MIME type: the server stores and serves the bytes, so the
 * declared type must match the actual content.
 */
export function detectAvatarType(bytes: Uint8Array): AvatarContentType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    ascii(bytes, 0, 4) === "RIFF" &&
    ascii(bytes, 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

function ascii(bytes: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...bytes.slice(start, end));
}
