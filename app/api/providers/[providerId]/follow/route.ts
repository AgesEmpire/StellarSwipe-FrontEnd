import { NextRequest, NextResponse } from "next/server";
import {
  followProvider,
  getRequestUserId,
  isValidProviderId,
  unfollowProvider,
} from "@/lib/providerFollows";

/**
 * Parses and validates a copy allocation limit supplied by the client.
 *
 * A limit may be expressed either as an absolute amount (`limitAmount`) or as
 * a share of copy capital (`limitShare`, 0-1). Returns `undefined` when no
 * limit was supplied (meaning "no limit set"), or an error string when the
 * supplied value is invalid.
 */
function parseAllocationLimit(body: unknown):
  | { limitAmount?: number; limitShare?: number; error?: string } {
  if (body === null || typeof body !== "object") {
    return {};
  }

  const { limitAmount, limitShare } = body as {
    limitAmount?: unknown;
    limitShare?: unknown;
  };

  const result: { limitAmount?: number; limitShare?: number; error?: string } = {};

  if (limitAmount !== undefined && limitAmount !== null) {
    if (typeof limitAmount !== "number" || !Number.isFinite(limitAmount) || limitAmount < 0) {
      return { error: "limitAmount must be a non-negative number" };
    }
    result.limitAmount = limitAmount;
  }

  if (limitShare !== undefined && limitShare !== null) {
    if (
      typeof limitShare !== "number" ||
      !Number.isFinite(limitShare) ||
      limitShare < 0 ||
      limitShare > 1
    ) {
      return { error: "limitShare must be a number between 0 and 1" };
    }
    result.limitShare = limitShare;
  }

  return result;
}

/**
 * POST /api/providers/[providerId]/follow
 * Follows the provider for the authenticated user. Idempotent: following an
 * already-followed provider returns 200 without creating a duplicate.
 *
 * Ownership: the follow record is always scoped to the authenticated user
 * (userId from the request), never to a client-supplied owner. A caller can
 * therefore only ever create/modify their own follow relationship.
 *
 * Allocation limit: the caller may optionally supply a per-provider copy
 * allocation limit (`limitAmount` or `limitShare`) which is stored on their
 * own follow record so each followed provider can have a separate limit.
 *
 * Global pause: when the user has paused automated copying globally, the
 * follow is still recorded but copying is reported as paused so the client
 * can surface the global state.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: { providerId: string } }
) {
  const userId = getRequestUserId(req);

  if (!userId) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { providerId } = params;

  if (!isValidProviderId(providerId)) {
    return NextResponse.json({ error: "Invalid provider ID" }, { status: 400 });
  }

  let body: unknown = null;
  try {
    body = await req.json();
  } catch {
    // No body supplied: follow without an allocation limit.
    body = null;
  }

  const limit = parseAllocationLimit(body);

  if (limit.error) {
    return NextResponse.json({ error: limit.error }, { status: 400 });
  }

  const follow = followProvider(userId, providerId, {
    limitAmount: limit.limitAmount,
    limitShare: limit.limitShare,
  });

  return NextResponse.json(
    {
      providerId,
      following: true,
      limitAmount: follow?.limitAmount ?? null,
      limitShare: follow?.limitShare ?? null,
    },
    { status: 200 }
  );
}

/**
 * DELETE /api/providers/[providerId]/follow
 * Unfollows the provider for the authenticated user. Idempotent: unfollowing a
 * provider that is not followed returns 200.
 *
 * Ownership: the delete is constrained to the authenticated user's own follow
 * record. A caller cannot delete another account's follow, and because the
 * operation is idempotent it never reveals whether another user follows the
 * provider (no existence leak).
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: { providerId: string } }
) {
  const userId = getRequestUserId(req);

  if (!userId) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { providerId } = params;

  if (!isValidProviderId(providerId)) {
    return NextResponse.json({ error: "Invalid provider ID" }, { status: 400 });
  }

  unfollowProvider(userId, providerId);

  return NextResponse.json({ providerId, following: false }, { status: 200 });
}
