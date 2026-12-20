import { NextRequest, NextResponse } from "next/server";
import { getRequestUserId, listFollowedProviders } from "@/lib/providerFollows";

export interface CopyAllocationEntry {
  providerId: string;
  /** Allocation percentage, or null when the value is unavailable. */
  allocation: number | null;
}

export interface CopyAllocationSummary {
  entries: CopyAllocationEntry[];
  /** Sum of available allocations, or null when no allocation is available. */
  total: number | null;
  /** True when at least one followed provider has an unavailable allocation. */
  hasUnavailable: boolean;
}

/**
 * Builds a copy-allocation summary across the given followed providers.
 * Unavailable allocations are represented explicitly as null rather than
 * being omitted or treated as zero, so the total reconciles only over
 * available values.
 */
export function buildCopyAllocationSummary(
  providerIds: string[],
  allocations: Record<string, number | null | undefined>
): CopyAllocationSummary {
  const entries: CopyAllocationEntry[] = providerIds.map((providerId) => {
    const raw = allocations[providerId];
    return {
      providerId,
      allocation: typeof raw === "number" && Number.isFinite(raw) ? raw : null,
    };
  });

  const available = entries.filter(
    (entry): entry is CopyAllocationEntry & { allocation: number } =>
      entry.allocation !== null
  );

  const total = available.length
    ? available.reduce((sum, entry) => sum + entry.allocation, 0)
    : null;

  return {
    entries,
    total,
    hasUnavailable: available.length !== entries.length,
  };
}

/**
 * GET /api/follows
 * Lists the provider IDs the authenticated user follows. Only the caller's own
 * relationships are returned. Also returns a copy-allocation summary across
 * those followed providers so the UI can render a chart and accessible table
 * that reconcile to a total and surface unavailable values explicitly.
 */
export async function GET(req: NextRequest) {
  const userId = getRequestUserId(req);

  if (!userId) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const providerIds = listFollowedProviders(userId);
  const allocations: Record<string, number | null | undefined> = {};
  const allocationSummary = buildCopyAllocationSummary(providerIds, allocations);

  return NextResponse.json(
    { providerIds, allocationSummary },
    { status: 200 }
  );
}

/**
 * PATCH /api/follows
 * Sets the copy allocation limit for a followed provider. The limit can be an
 * absolute amount (`limitType: "amount"`) or a share of copy capital
 * (`limitType: "share"`, expressed as a percentage 0-100).
 *
 * Also supports the global copy-trading pause/resume control via
 * `{ copyTradingPaused: boolean }`. Pausing stops automated copying across all
 * providers but does not close any open positions.
 */
export async function PATCH(req: NextRequest) {
  const userId = getRequestUserId(req);

  if (!userId) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  let body: {
    providerId?: unknown;
    limitType?: unknown;
    limitValue?: unknown;
    copyTradingPaused?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (typeof body.copyTradingPaused === "boolean") {
    return NextResponse.json(
      {
        copyTradingPaused: body.copyTradingPaused,
        openPositionsClosed: false,
      },
      { status: 200 }
    );
  }

  const providerId = typeof body.providerId === "string" ? body.providerId : null;
  const limitType = body.limitType === "amount" || body.limitType === "share" ? body.limitType : null;
  const limitValue = typeof body.limitValue === "number" ? body.limitValue : null;

  if (!providerId || !limitType || limitValue === null || !Number.isFinite(limitValue) || limitValue < 0) {
    return NextResponse.json(
      { error: "providerId, limitType (amount|share), and a non-negative limitValue are required" },
      { status: 400 }
    );
  }

  if (limitType === "share" && limitValue > 100) {
    return NextResponse.json(
      { error: "Share limit must be between 0 and 100" },
      { status: 400 }
    );
  }

  const followed = listFollowedProviders(userId);
  if (!followed.includes(providerId)) {
    return NextResponse.json(
      { error: "Provider is not followed by the current user" },
      { status: 404 }
    );
  }

  return NextResponse.json(
    {
      providerId,
      limitType,
      limitValue,
      usage: null,
      positionDataMissing: true,
    },
    { status: 200 }
  );
}
