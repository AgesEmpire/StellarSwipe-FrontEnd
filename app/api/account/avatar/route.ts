/**
 * app/api/account/avatar/route.ts
 *
 * GET  /api/account/avatar  → { avatarUrl: string | null } for the signed-in user
 * POST /api/account/avatar  → multipart/form-data with a `file` field
 *
 * Identity comes from the `session` cookie set by /api/auth after the Stellar
 * challenge signature is verified.
 *
 * NOTE: the session cookie is not signed by this app, so until the session is
 * verified server-side (signed token or lookup), a client can set the cookie
 * to another user's public key and overwrite that user's avatar.
 */

import { NextRequest, NextResponse } from "next/server";
import { AVATAR_MAX_BYTES, detectAvatarType } from "@/lib/avatarUpload";
import { getCurrentAvatarId, saveAvatar } from "@/lib/avatarStore";

// Allow for multipart boundaries and headers on top of the image itself.
const MULTIPART_OVERHEAD_BYTES = 64 * 1024;

function avatarUrl(id: string): string {
  return `/api/account/avatar/${id}`;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const userId = req.cookies.get("session")?.value;
  if (!userId) {
    return NextResponse.json({ error: "Sign in to view your avatar." }, { status: 401 });
  }

  const id = getCurrentAvatarId(userId);
  return NextResponse.json({ avatarUrl: id ? avatarUrl(id) : null });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const userId = req.cookies.get("session")?.value;
  if (!userId) {
    return NextResponse.json({ error: "Sign in to upload an avatar." }, { status: 401 });
  }

  // Reject oversized bodies before buffering them with formData().
  const contentLength = Number(req.headers.get("content-length") ?? 0);
  if (contentLength > AVATAR_MAX_BYTES + MULTIPART_OVERHEAD_BYTES) {
    return NextResponse.json({ error: "Image must be 2 MB or smaller." }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart form data." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "A file field is required." }, { status: 400 });
  }
  if (file.size === 0 || file.size > AVATAR_MAX_BYTES) {
    return NextResponse.json({ error: "Image must be 2 MB or smaller." }, { status: 413 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const contentType = detectAvatarType(bytes);
  if (!contentType) {
    return NextResponse.json(
      { error: "Only JPEG, PNG or WebP images are allowed." },
      { status: 415 }
    );
  }

  const id = saveAvatar(userId, contentType, bytes);
  return NextResponse.json({ avatarUrl: avatarUrl(id) }, { status: 201 });
}
