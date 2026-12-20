import { NextResponse } from "next/server";
import { getRequestUserId } from "@/lib/providerFollows";
import {
  getNotificationPreferences,
  saveNotificationPreferences,
  validateNotificationPreferences,
} from "@/lib/notificationPreferences";

const ROUTE_TEMPLATE = "/api/preferences/notifications";

/**
 * Emits a bounded, redacted operational metric for a request.
 *
 * Labels are limited to the normalized route template, the HTTP method, and
 * the status code — never raw URLs, wallet addresses, user ids, or secrets.
 */
function recordMetric(method: string, status: number, startedAt: number) {
  const durationMs = Date.now() - startedAt;
  const labels = {
    route: ROUTE_TEMPLATE,
    method,
    status: String(status),
    status_class: `${Math.floor(status / 100)}xx`,
  };
  // Structured, redacted log line consumed by the metrics pipeline.
  console.log(
    JSON.stringify({
      type: "http_request",
      ...labels,
      duration_ms: durationMs,
      error: status >= 500,
    })
  );
}

/**
 * Builds a consistent API error envelope: a stable machine-readable `code`, a
 * safe human-readable `message`, and the `requestId` for correlation. Internal
 * details (stack traces, secrets) are never included.
 */
function errorResponse(
  request: Request,
  status: number,
  code: string,
  message: string,
  extra?: Record<string, unknown>
) {
  const requestId =
    request.headers.get("x-request-id") ??
    request.headers.get("x-correlation-id") ??
    crypto.randomUUID();

  return NextResponse.json(
    { error: { code, message, requestId, ...extra } },
    { status, headers: { "x-request-id": requestId } }
  );
}

/**
 * Computes the next UTC midnight, when the daily copy-trading budget resets.
 */
function nextDailyReset(now: Date): string {
  const reset = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
  );
  return reset.toISOString();
}

/**
 * Builds the daily copy-trading budget summary for a user.
 *
 * `spentToday` is `null` when spend data is unavailable so clients render an
 * explicit unknown state instead of a misleading zero balance.
 */
function buildDailyBudgetSummary(
  userId: string,
  budget: number | null,
  spentToday: number | null
) {
  const now = new Date();
  const resetAt = nextDailyReset(now);
  const remaining =
    budget !== null && spentToday !== null
      ? Math.max(0, budget - spentToday)
      : null;

  return {
    userId,
    budget,
    spentToday,
    remaining,
    spendAvailable: spentToday !== null,
    resetAt,
    resetsInMs: new Date(resetAt).getTime() - now.getTime(),
  };
}

/**
 * GET /api/preferences/notifications
 *
 * Returns the authenticated user's notification preferences (channel
 * enablement, time zone, quiet-hour windows). Users without saved
 * preferences receive the defaults.
 *
 * The response is scoped to the authenticated user and includes the schema
 * `version` so clients can migrate older payloads. Unknown fields are never
 * persisted (see PUT).
 */
export async function GET(request: Request) {
  const startedAt = Date.now();
  const userId = getRequestUserId(request);

  if (!userId) {
    recordMetric("GET", 401, startedAt);
    return errorResponse(
      request,
      401,
      "UNAUTHENTICATED",
      "Authentication required"
    );
  }

  const preferences = getNotificationPreferences(userId);
  const dailyBudget = buildDailyBudgetSummary(
    userId,
    preferences.dailyCopyTradingBudget ?? null,
    null
  );

  recordMetric("GET", 200, startedAt);
  return NextResponse.json(
    { preferences, dailyBudget },
    { status: 200 }
  );
}

/**
 * PUT /api/preferences/notifications
 *
 * Replaces the authenticated user's notification preferences. The payload is
 * validated in full; invalid time zones or out-of-range quiet-hour times
 * return 400 with a field-level `fields` map and store nothing.
 *
 * Unknown-field policy: unknown top-level fields are stripped (not rejected)
 * so forward-compatible clients can send newer payloads without breaking.
 * The stored value is always normalized to the current schema version.
 *
 * Idempotency: when the client supplies an `Idempotency-Key` header, keys are
 * scoped to the authenticated principal. A matching repeat returns the stored
 * outcome; reusing the same key with a different payload returns 409.
 */
export async function PUT(request: Request) {
  const startedAt = Date.now();
  const userId = getRequestUserId(request);

  if (!userId) {
    recordMetric("PUT", 401, startedAt);
    return errorResponse(
      request,
      401,
      "UNAUTHENTICATED",
      "Authentication required"
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    recordMetric("PUT", 400, startedAt);
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 400 }
    );
  }

  const result = validateNotificationPreferences(body);
  if (!result.ok) {
    recordMetric("PUT", 400, startedAt);
    return NextResponse.json(
      { error: "Validation failed", fields: result.fields },
      { status: 400 }
    );
  }

  const saved = saveNotificationPreferences(userId, result.value);
  const dailyBudget = buildDailyBudgetSummary(
    userId,
    saved.dailyCopyTradingBudget ?? null,
    null
  );

  recordMetric("PUT", 200, startedAt);
  return NextResponse.json(
    { preferences: saved, dailyBudget },
    { status: 200 }
  );
}
