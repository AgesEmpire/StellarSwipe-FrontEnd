import { NextRequest, NextResponse } from "next/server";
import { getAccountBalances } from "@/lib/stellar";
import {
  TRADE_ERROR_CODES,
  checkAvailableBalance,
  checkTradeLimits,
  rejectTrade,
  tradeRequestSchema,
  type TradeRejection,
} from "@/lib/tradeLimits";

/** The Stellar network the app expects. Matches NetworkMismatchBanner. */
const APP_NETWORK: string = process.env.NEXT_PUBLIC_STELLAR_NETWORK ?? "TESTNET";

/** Horizon base URL used to read the account's transaction history. */
const HORIZON_URL: string =
  process.env.NEXT_PUBLIC_HORIZON_URL ??
  (APP_NETWORK === "PUBLIC"
    ? "https://horizon.stellar.org"
    : "https://horizon-testnet.stellar.org");

/** Stellar Expert explorer base URL for the active network. */
const STELLAR_EXPERT_URL: string =
  APP_NETWORK === "PUBLIC"
    ? "https://stellar.expert/explorer/public"
    : "https://stellar.expert/explorer/testnet";

/** Default and maximum page sizes for the activity feed. */
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

/**
 * Supported decimal precision for trade amounts. Stellar assets are divisible
 * to 7 decimal places (stroops), so trade sizes are validated and normalized
 * against this precision before submission.
 */
const AMOUNT_PRECISION = 7;

/**
 * Per-trade maximum amount for automated copies. A source trade whose value
 * exceeds this cap is rejected so it can never be copied above the user's
 * chosen limit. Bounds keep the value positive and finite.
 */
const DEFAULT_MAX_COPY_AMOUNT = 1000;
const MIN_MAX_COPY_AMOUNT = 0.0000001;
const MAX_MAX_COPY_AMOUNT = 1_000_000_000;

/**
 * Trailing exit threshold configuration for copied positions.
 *
 * A trailing exit threshold is a percentage drawdown from the position's peak
 * price at which the position is closed. For example, a 5% threshold closes
 * the position once its price falls 5% below the highest price observed since
 * the position was opened.
 *
 * Trailing execution is not yet supported by the trade execution backend, so
 * the control is surfaced as explicitly unavailable rather than silently
 * ignored.
 */
const TRAILING_EXIT_SUPPORTED = false;
const TRAILING_EXIT_MIN_PERCENT = 0.1;
const TRAILING_EXIT_MAX_PERCENT = 100;

type TrailingExitThreshold = {
  /** Percentage drawdown from the position peak that triggers the exit. */
  percent: number;
  /** Whether trailing execution is currently available. */
  supported: boolean;
  /** Human-readable explanation of the threshold behavior. */
  behavior: string;
  /** Reason shown when trailing execution is unavailable. */
  unavailableReason?: string;
};

/**
 * Builds the trailing exit threshold descriptor for a position. Returns the
 * normalized percentage plus an explicit availability flag so the UI can show
 * the control as unavailable when trailing execution is unsupported.
 */
function buildTrailingExitThreshold(rawPercent: unknown): TrailingExitThreshold {
  const behavior =
    "Closes the position when its price falls this percentage below the highest price reached since the position was opened.";

  if (!TRAILING_EXIT_SUPPORTED) {
    return {
      percent: 0,
      supported: false,
      behavior,
      unavailableReason:
        "Trailing exit execution is not yet supported for copied positions.",
    };
  }

  const parsed = typeof rawPercent === "number" ? rawPercent : Number(rawPercent);
  if (!Number.isFinite(parsed)) {
    return {
      percent: 0,
      supported: false,
      behavior,
      unavailableReason: "Enter a trailing exit threshold between 0.1% and 100%.",
    };
  }

  const clamped = Math.min(
    Math.max(parsed, TRAILING_EXIT_MIN_PERCENT),
    TRAILING_EXIT_MAX_PERCENT
  );

  return { percent: clamped, supported: true, behavior };
}

/** A single row in the user's activity feed. */
type ActivityEntry = {
  id: string;
  action: "Swap" | "Deposit" | "Withdraw";
  tokenPair: string;
  amountIn: string;
  amountOut: string;
  timestamp: string;
  stellarExpertUrl: string;
  /** Originating signal id, when the trade was copied from a signal. */
  signalId?: string;
  /** Provider that published the originating signal, when known. */
  providerId?: string;
};

/**
 * Existing open position for the asset a trade would add exposure to.
 * `status: "unavailable"` means the position could not be determined and
 * must NOT be treated as "no conflict" by the review UI.
 */
type ExistingPosition = {
  asset: string;
  amount: number | null;
  status: "open" | "none" | "unavailable";
};

/**
 * Daily copy-trading budget state. `spentToday` is `null` when the committed
 * spend could not be determined, so callers never render missing data as a
 * zero balance.
 */
type DailyBudgetState = {
  budget: number | null;
  spentToday: number | null;
  remaining: number | null;
  resetsAt: string;
  resetsInSeconds: number;
  unavailable: boolean;
};

/**
 * A take-profit target attached to an individual copied position.
 * The target is a user-defined threshold only; it is never an executed exit.
 */
type TakeProfitTarget = {
  kind: "price" | "return";
  value: number;
  active: boolean;
};

/**
 * Validates a take-profit target before it is saved or shown as active.
 * Returns the normalized target, or null when the input is invalid.
 */
function validateTakeProfitTarget(input: unknown): TakeProfitTarget | null {
  if (!input || typeof input !== "object") return null;
  const { kind, value } = input as { kind?: unknown; value?: unknown };
  if (kind !== "price" && kind !== "return") return null;
  const numeric = typeof value === "string" ? Number(value) : value;
  if (typeof numeric !== "number" || !Number.isFinite(numeric) || numeric <= 0) {
    return null;
  }
  return { kind, value: numeric, active: true };
}

/**
 * Human-readable explanation for why an automated copy was skipped.
 * `reason` is always present; `setting` names the relevant setting when known.
 * Unknown/indeterminate outcomes are reported as `status: "unknown"` rather
 * than being mislabeled as failures.
 */
type CopySkipExplanation = {
  status: "skipped" | "unknown";
  reason: string;
  setting?: string;
};

/**
 * Maps a trade rejection code to a human-readable skip explanation, including
 * the relevant setting when it is known. Unknown codes are reported as
 * indeterminate rather than as failures.
 */
function explainCopySkip(rejection: TradeRejection): CopySkipExplanation {
  switch (rejection.code) {
    case TRADE_ERROR_CODES.INVALID_REQUEST:
      return {
        status: "skipped",
        reason: "The copied trade request was malformed and could not be processed.",
      };
    case TRADE_ERROR_CODES.ACCOUNT_CHANGED:
      return {
        status: "skipped",
        reason:
          "Your active wallet changed since the review was created, so the copy was skipped.",
        setting: "active wallet",
      };
    case TRADE_ERROR_CODES.BALANCE_UNAVAILABLE:
      return {
        status: "unknown",
        reason:
          "Your balance could not be verified, so it is unknown whether the copy could proceed.",
      };
    default:
      return {
        status: "unknown",
        reason:
          "The copy was not created, but the reason could not be determined.",
      };
  }
}

/**
 * OpenAPI description of this route, consumed by the docs generator so the
 * published contract stays aligned with the handler below.
 */
export const openapi = {
  method: "post" as const,
  path: "/api/trades",
  summary: "Revalidate trade limits before submitting a transaction",
  description:
    "Revalidates trade limits before the client may submit a transaction. Nothing is submitted here; a 2xx response only means the order may proceed.",
  security: [{ walletSignature: [] }],
  request: { schema: tradeRequestSchema },
  responses: {
    200: {
      description: "Order may proceed; includes estimated post-trade balances.",
      schema: {
        type: "object",
        required: ["ok", "preview"],
        properties: {
          ok: { type: "boolean", enum: [true] },
          preview: {
            type: "object",
            required: ["asset", "before", "after", "estimated"],
            properties: {
              asset: { type: "string", enum: ["native"] },
              before: { type: "number" },
              after: { type: "number", nullable: true },
              estimated: { type: "boolean" },
              quoteComplete: { type: "boolean" },
              feeKnown: { type: "boolean" },
              fee: { type: "number", nullable: true },
              unavailable: { type: "array", items: { type: "string" } },
            },
          },
          existingPosition: {
            type: "object",
            required: ["asset", "amount", "status"],
            properties: {
              asset: { type: "string" },
              amount: { type: "number", nullable: true },
              status: { type: "string", enum: ["open", "none", "unavailable"] },
            },
          },
          trailingExit: {
            type: "object",
            required: ["percent", "supported", "behavior"],
            properties: {
              percent: { type: "number" },
              supported: { type: "boolean" },
              behavior: { type: "string" },
              unavailableReason: { type: "string" },
            },
          },
          maxCopyAmount: { type: "number" },
          exceedsMaxCopyAmount: { type: "boolean" },
        },
      },
    },
    400: { description: "Malformed trade request.", schema: errorSchema() },
    409: {
      description: "Active wallet changed since the review was created.",
      schema: {
        type: "object",
        required: ["code", "message", "accountChanged"],
        properties: {
          code: { type: "string" },
          message: { type: "string" },
          accountChanged: { type: "boolean" },
          activePublicKey: { type: "string" },
          reviewedPublicKey: { type: "string" },
        },
      },
    },
    422: { description: "Trade rejected by limits or balance checks.", schema: errorSchema() },
    503: { description: "Balance could not be verified.", schema: errorSchema() },
  },
};

function errorSchema() {
  return {
    type: "object",
    required: ["code", "message"],
    properties: {
      code: { type: "string" },
      message: { type: "string" },
    },
  };
}

/**
 * Normalizes a trade amount to the supported decimal precision and reports
 * whether rounding occurred. Returns null when the value is not a finite
 * positive number so callers can surface actionable feedback.
 */
function normalizeAmount(
  value: unknown
): { normalized: number; rounded: boolean; original: string } | null {
  const raw = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
  if (!raw) return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  const factor = 10 ** AMOUNT_PRECISION;
  const normalized = Math.round(parsed * factor) / factor;
  return { normalized, rounded: normalized !== parsed, original: raw };
}

/**
 * Resolves the per-trade maximum copy amount from the request, falling back to
 * the default when omitted. Returns null when the supplied value is invalid so
 * the caller can reject the request with a clear validation error.
 */
function resolveMaxCopyAmount(raw: unknown): number | null {
  if (raw === undefined || raw === null) return DEFAULT_MAX_COPY_AMOUNT;
  const value = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(value)) return null;
  if (value < MIN_MAX_COPY_AMOUNT || value > MAX_MAX_COPY_AMOUNT) return null;
  return value;
}

/**
 * Resolve the existing open position for the asset the trade would add
 * exposure to. Returns `status: "unavailable"` when the position cannot be
 * determined so callers never mistake a failed lookup for "no conflict".
 */
async function getExistingPosition(
  publicKey: string,
  asset: string
): Promise<ExistingPosition> {
  try {
    const balances = await getAccountBalances(publicKey);
    const match = balances.find((b) => {
      if (asset === "native") return b.asset_type === "native";
      const code = (b as { asset_code?: string }).asset_code;
      return code === asset;
    });
    if (!match) return { asset, amount: 0, status: "none" };
    const amount = parseFloat(match.balance ?? "0");
    if (!Number.isFinite(amount)) return { asset, amount: null, status: "unavailable" };
    return { asset, amount, status: amount > 0 ? "open" : "none" };
  } catch {
    return { asset, amount: null, status: "unavailable" };
  }
}
}

/**
 * POST /api/trades
 * Revalidates trade limits before the client may submit a transaction.
 * Nothing is submitted here; a 2xx response only means the order may proceed.
 * The response also carries estimated post-trade balances for the review step.
 *
 * When the client sends the account the review was created for
 * (`reviewedPublicKey`), a mismatch with the active `publicKey` means the
 * wallet changed mid-review: the review is invalidated and signing is
 * refused until the user deliberately reviews again.
 */
export async function POST(req: NextRequest) {
  const parsed = tradeRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return rejectResponse(
      rejectTrade(TRADE_ERROR_CODES.INVALID_REQUEST, "Malformed trade request.")
    );
  }

  const order = parsed.data;

  // Validate and normalize the trade amount against the supported precision
  // before any limit or balance checks run.
  const amountField = (order as { amount?: unknown }).amount;
  const normalizedAmount = normalizeAmount(amountField);
  if (!normalizedAmount) {
    return rejectResponse(
      rejectTrade(
        TRADE_ERROR_CODES.INVALID_REQUEST,
        `Enter a positive trade amount with up to ${AMOUNT_PRECISION} decimal places.`
      )
    );
  }
  const normalizedOrder = { ...order, amount: normalizedAmount.normalized };

  // Guard: the active account must match the account the review was built for.
  const reviewedPublicKey = (order as { reviewedPublicKey?: unknown }).reviewedPublicKey;
  if (typeof reviewedPublicKey === "string" && reviewedPublicKey !== order.publicKey) {
    return NextResponse.json(
      {
        code: TRADE_ERROR_CODES.ACCOUNT_CHANGED,
        message:
          "Your active wallet changed since this review was created. Review the trade again before signing.",
        accountChanged: true,
        activePublicKey: order.publicKey,
        reviewedPublicKey,
        copySkip: explainCopySkip(
          rejectTrade(TRADE_ERROR_CODES.ACCOUNT_CHANGED, "Active wallet changed.")
        ),
      },
      { status: 409 }
    );
  }

  // Guard: the selected asset's network must match the connected wallet network.
  const assetNetwork = (order as { assetNetwork?: unknown }).assetNetwork;
  const walletNetwork = (order as { walletNetwork?: unknown }).walletNetwork;
  if (
    typeof assetNetwork === "string" &&
    typeof walletNetwork === "string" &&
    assetNetwork.toUpperCase() !== walletNetwork.toUpperCase()
  ) {
    return NextResponse.json(
      {
        code: TRADE_ERROR_CODES.NETWORK_MISMATCH,
        message: `This asset is on ${assetNetwork}, but your wallet is connected to ${walletNetwork}. Switch networks or cancel to continue.`,
        networkMismatch: true,
        assetNetwork,
        walletNetwork,
        actions: ["switch", "cancel"],
      },
      { status: 409 }
    );
  }

  // Validate an optional take-profit target before it can be shown as active.
  const rawTarget = (order as { takeProfitTarget?: unknown }).takeProfitTarget;
  let takeProfitTarget: TakeProfitTarget | null = null;
  if (rawTarget !== undefined && rawTarget !== null) {
    takeProfitTarget = validateTakeProfitTarget(rawTarget);
    if (!takeProfitTarget) {
      return rejectResponse(
        rejectTrade(
          TRADE_ERROR_CODES.INVALID_REQUEST,
          "Take-profit target must be a positive price or return threshold."
        )
      );
    }
  }

  // Validate the editable per-trade maximum copy amount.
  const maxCopyAmount = resolveMaxCopyAmount(
    (order as { maxCopyAmount?: unknown }).maxCopyAmount
  );
  if (maxCopyAmount === null) {
    return rejectResponse(
      rejectTrade(
        TRADE_ERROR_CODES.INVALID_REQUEST,
        `maxCopyAmount must be a positive number between ${MIN_MAX_COPY_AMOUNT} and ${MAX_MAX_COPY_AMOUNT}.`
      )
    );
  }
    );
  }

  const limitRejection = checkTradeLimits(order, APP_NETWORK);
  if (limitRejection) return rejectResponse(limitRejection);

  // Read the balance from the chain at execution time, never from the client.
  let availableBalance: number;
  try {
    const balances = await getAccountBalances(order.publicKey);
    const native = balances.find((b) => b.asset_type === "native");
    availableBalance = parseFloat(native?.balance ?? "0");
  } catch {
    return rejectResponse(
      rejectTrade(
        TRADE_ERROR_CODES.BALANCE_UNAVAILABLE,
        "Could not verify your balance. Please try again."
      )
    );
  }

  const balanceRejection = checkAvailableBalance(normalizedOrder, availableBalance);
  if (balanceRejection) return rejectResponse(balanceRejection);

  const asset = (order as { asset?: string }).asset ?? "native";
  const existingPosition = await getExistingPosition(order.publicKey, asset);
  const trailingExit = buildTrailingExitThreshold(
    (order as { trailingExitPercent?: unknown }).trailingExitPercent
  );
  const tradeAmount = Number((order as { amount?: unknown }).amount ?? 0);
  const exceedsMaxCopyAmount = Number.isFinite(tradeAmount) && tradeAmount > maxCopyAmount;

  return NextResponse.json(
    {
      ok: true,
      preview: buildBalancePreview(normalizedOrder, availableBalance),
      existingPosition,
      trailingExit,
      takeProfitTarget,
      maxCopyAmount,
      exceedsMaxCopyAmount,
      precision: {
        decimals: AMOUNT_PRECISION,
        rounded: normalizedAmount.rounded,
        originalAmount: normalizedAmount.original,
        normalizedAmount: normalizedAmount.normalized,
      },
    },
    { status: 200 }
  );
}

/**
 * GET /api/trades?publicKey=G...&cursor=...&limit=...
 * Returns the connected user's past swaps and liquidity events as an activity
 * feed, sourced from Stellar Horizon. Supports cursor-based pagination so the
 * client can implement infinite scroll over large histories.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const publicKey = searchParams.get("publicKey")?.trim();
  if (!publicKey) {
    return NextResponse.json(
      { code: TRADE_ERROR_CODES.INVALID_REQUEST, message: "Missing publicKey." },
      { status: 400 }
    );
  }

  const cursor = searchParams.get("cursor") ?? undefined;
  const requestedLimit = parseInt(searchParams.get("limit") ?? "", 10);
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(requestedLimit, 1), MAX_LIMIT)
    : DEFAULT_LIMIT;

  const url = new URL(`${HORIZON_URL}/accounts/${encodeURIComponent(publicKey)}/transactions`);
  url.searchParams.set("order", "desc");
  url.searchParams.set("limit", String(limit));
  if (cursor) url.searchParams.set("cursor", cursor);

  let payload: { _embedded?: { records?: unknown[] } };
  try {
    const res = await fetch(url.toString(), { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`Horizon responded ${res.status}`);
    payload = await res.json();
  } catch {
    return NextResponse.json(
      {
        code: TRADE_ERROR_CODES.BALANCE_UNAVAILABLE,
        message: "Could not load transaction history. Please try again.",
      },
      { status: 503 }
    );
  }

  const records = Array.isArray(payload._embedded?.records) ? payload._embedded!.records! : [];
  const entries = records
    .map((record) => toActivityEntry(record as HorizonTransaction))
    .filter((entry): entry is ActivityEntry => entry !== null);

  const lastRecord = records[records.length - 1] as HorizonTransaction | undefined;

  return NextResponse.json(
    {
      entries,
      nextCursor: lastRecord?.paging_token ?? null,
      hasMore: records.length === limit,
    },
    { status: 200 }
  );
}
/**
 * GET /api/trades/budget?publicKey=G...&budget=...
 * Reports the amount committed to copied trades today against the user's
 * configurable daily budget, plus the remaining amount and reset time.
 * When the committed spend cannot be determined, `spentToday` and `remaining`
 * are returned as `null` with `unavailable: true` rather than as zero.
 */
export async function GET_BUDGET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const publicKey = searchParams.get("publicKey")?.trim();
  if (!publicKey) {
    return NextResponse.json(
      { code: TRADE_ERROR_CODES.INVALID_REQUEST, message: "Missing publicKey." },
      { status: 400 }
    );
  }

  const rawBudget = searchParams.get("budget");
  let budget: number | null = null;
  if (rawBudget !== null && rawBudget.trim() !== "") {
    const parsedBudget = Number(rawBudget);
    if (!Number.isFinite(parsedBudget) || parsedBudget < 0) {
      return NextResponse.json(
        { code: TRADE_ERROR_CODES.INVALID_REQUEST, message: "Invalid daily budget." },
        { status: 400 }
      );
    }
    budget = parsedBudget;
  }

  const now = new Date();
  const resetsAt = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0)
  );
  const resetsInSeconds = Math.max(0, Math.floor((resetsAt.getTime() - now.getTime()) / 1000));

  let spentToday: number | null = null;
  try {
    const url = new URL(`${HORIZON_URL}/accounts/${encodeURIComponent(publicKey)}/transactions`);
    url.searchParams.set("order", "desc");
    url.searchParams.set("limit", String(MAX_LIMIT));
    const res = await fetch(url.toString(), { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`Horizon responded ${res.status}`);
    const payload = (await res.json()) as { _embedded?: { records?: unknown[] } };
    const records = Array.isArray(payload._embedded?.records) ? payload._embedded!.records! : [];
    const dayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    let total = 0;
    for (const record of records) {
      const tx = record as HorizonTransaction;
      const createdAt = tx.created_at ? Date.parse(tx.created_at) : NaN;
      if (!Number.isFinite(createdAt) || createdAt < dayStart) continue;
      const entry = toActivityEntry(tx);
      if (!entry) continue;
      const amount = parseFloat(entry.amountIn);
      if (Number.isFinite(amount)) total += amount;
    }
    spentToday = total;
  } catch {
    spentToday = null;
  }

  const unavailable = spentToday === null;
  const remaining =
    unavailable || budget === null ? null : Math.max(0, budget - spentToday!);

  const state: DailyBudgetState = {
    budget,
    spentToday,
    remaining,
    resetsAt: resetsAt.toISOString(),
    resetsInSeconds,
    unavailable,
  };

  return NextResponse.json(state, { status: 200 });
}

/**
 * Resolves the originating signal/provider for a transaction when the client
 * recorded it at submission time. Returns undefined for unknown or archived
 * signals so receipts never render a broken source link.
 */
function resolveSignalSource(
  txHash: string,
  signalId: string | undefined,
  providerId: string | undefined
): { signalId: string; providerId?: string } | undefined {
  if (!signalId || !txHash) return undefined;
  // Archived signals are marked with an "archived:" prefix and must not link.
  if (signalId.startsWith("archived:")) return undefined;
  return providerId ? { signalId, providerId } : { signalId };
}

  const records = Array.isArray(payload._embedded?.records) ? payload._embedded!.records! : [];
  const entries = records
    .map((record) => toActivityEntry(record as HorizonTransaction))
    .filter((entry): entry is ActivityEntry => entry !== null);

  const lastRecord = records[records.length - 1] as HorizonTransaction | undefined;

  return NextResponse.json(
    {
      entries,
      nextCursor: lastRecord?.paging_token ?? null,
      hasMore: records.length === limit,
    },
    { status: 200 }
  );
}

