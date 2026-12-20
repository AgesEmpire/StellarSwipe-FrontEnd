import { NextResponse } from "next/server";
import { getRequestUserId } from "@/lib/providerFollows";
import {
  getUserProfile,
  saveUserProfile,
  validateUserProfile,
} from "@/lib/userProfile";

/**
 * GET /api/profile
 *
 * Returns the authenticated user's profile (display name, bio, avatar) and
 * derived stats. Users who never saved a profile receive empty defaults.
 */
export async function GET(request: Request) {
  const userId = getRequestUserId(request);

  if (!userId) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Authentication required" } },
      { status: 401 }
    );
  }

  return NextResponse.json(getUserProfile(userId), { status: 200 });
}

/**
 * PUT /api/profile
 *
 * Replaces the authenticated user's editable profile fields. The payload is
 * validated in full; invalid input returns 400 with a field-level `fields`
 * map and stores nothing. Stats are read-only and ignored if sent.
 */
export async function PUT(request: Request) {
  const userId = getRequestUserId(request);

  if (!userId) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Authentication required" } },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const result = validateUserProfile(body);
  if (!result.ok) {
    return NextResponse.json(
      { error: "Validation failed", fields: result.fields },
      { status: 400 }
    );
  }

  return NextResponse.json(saveUserProfile(userId, result.value), {
    status: 200,
  });
}
