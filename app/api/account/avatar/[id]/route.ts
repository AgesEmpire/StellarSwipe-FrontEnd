/**
 * app/api/account/avatar/[id]/route.ts
 *
 * GET /api/account/avatar/:id → raw image bytes for a stored avatar.
 */

import { NextResponse } from "next/server";
import { getAvatar } from "@/lib/avatarStore";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
): Promise<NextResponse> {
  const avatar = getAvatar(params.id);
  if (!avatar) {
    return NextResponse.json({ error: "Avatar not found." }, { status: 404 });
  }

  return new NextResponse(avatar.bytes, {
    headers: {
      "Content-Type": avatar.contentType,
      "Content-Length": String(avatar.bytes.byteLength),
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
