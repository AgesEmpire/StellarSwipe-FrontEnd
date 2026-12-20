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
