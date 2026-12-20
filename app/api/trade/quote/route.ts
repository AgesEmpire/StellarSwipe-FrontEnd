/**
 * /api/trade/quote
 *
 * POST  — validates a trade request and returns a server-side preview
 *         (estimates + expiry) before any execution happens.
 * GET   — re-checks a previously issued quote by `quoteId`; returns 410 once
 *         the quote has expired so the client can request a fresh one.
 *
 * Stub: reference prices, fees and the quote store are in-memory placeholders.
 * Replace `REFERENCE_PRICES` with a Horizon/Soroban RPC lookup and the
 * `quotes` map with a shared store (e.g. Redis) before production use.
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const SUPPORTED_ASSETS = ["XLM", "USDC"] as const;
const SUPPORTED_NETWORKS = ["testnet", "pubnet"] as const;
const QUOTE_TTL_MS = 30_000;
const FEE_RATE = 0.001; // 10 bps
const SLIPPAGE_BPS = 50;

// Precision used for both asset and fiat amounts. Asset units allow up to 7
// decimals (Stellar stroops); fiat is quoted to 2 decimals. Both modes share
// the same minimum so validation is consistent regardless of input focus.
const ASSET_DECIMALS = 7;
const FIAT_DECIMALS = 2;
const MIN_AMOUNT = 0.0000001;

// Trailing exit threshold bounds (percent). A trailing exit triggers a close
// once the position's price retraces by this percentage from its peak.
const MIN_TRAILING_THRESHOLD_PCT = 0.1;
const MAX_TRAILING_THRESHOLD_PCT = 50;

// Trailing exits are not yet executable on-chain. The control is surfaced to
// users as unavailable until execution support ships.
const TRAILING_EXIT_SUPPORTED = false;

// Per-trade maximum amount (in fiat/USDC) for automated copies. A source
// trade whose value exceeds this cap is flagged so the review step can mark
// it clearly instead of silently copying an oversized trade.
const DEFAULT_MAX_TRADE_AMOUNT = 1000;
const MAX_TRADE_AMOUNT_LIMIT = 1_000_000;

// Reference price of each asset in USDC. Missing entry => market unavailable.
const REFERENCE_PRICES: Partial<Record<(typeof SUPPORTED_ASSETS)[number], number>> = {
  XLM: 0.12,
  USDC: 1,
};

// Stellar public keys: "G" + 55 base32 characters
const STELLAR_ADDRESS = /^G[A-Z2-7]{55}$/;

const amountPattern = new RegExp(`^\\d+(\\.\\d{1,${ASSET_DECIMALS}})?$`);
const percentPattern = /^\d+(\.\d{1,2})?$/;

const quoteRequestSchema = z.object({
  asset: z.enum(SUPPORTED_ASSETS),
  direction: z.enum(["BUY", "SELL"]),
  // Which field the user edited. The other amount is derived from the quote.
  inputMode: z.enum(["asset", "fiat"]).default("asset"),
  amount: z
    .string()
    .trim()
    .regex(amountPattern, `Amount must be a positive number with up to ${ASSET_DECIMALS} decimals`)
    .refine((v) => Number(v) >= MIN_AMOUNT, `Amount must be at least ${MIN_AMOUNT}`),
  // Optional percentage-of-holding entry. When supplied, the amount is derived
  // from the selected asset holding instead of being typed directly.
  percent: z
    .string()
    .trim()
    .regex(percentPattern, "Percentage must be a number with up to 2 decimals")
    .refine((v) => Number(v) > 0 && Number(v) <= 100, "Percentage must be between 0 and 100")
    .optional(),
  wallet: z.string().trim().regex(STELLAR_ADDRESS, "Wallet must be a valid Stellar address"),
  network: z.enum(SUPPORTED_NETWORKS),
  // Optional current balances so the review step can preview post-trade
  // balances. Missing entries are surfaced as unavailable estimates.
  balances: z
    .object({
      asset: z.string().trim().regex(amountPattern).optional(),
      fiat: z.string().trim().regex(amountPattern).optional(),
    })
    .optional(),
  // Optional trailing exit threshold (percent) for copied positions. When set,
  // the position closes if price retraces this percentage from its peak.
  trailingExitThresholdPct: z
    .number()
    .min(MIN_TRAILING_THRESHOLD_PCT, `Threshold must be at least ${MIN_TRAILING_THRESHOLD_PCT}%`)
    .max(MAX_TRAILING_THRESHOLD_PCT, `Threshold must be at most ${MAX_TRAILING_THRESHOLD_PCT}%`)
    .optional(),
  // Optional per-trade cap (fiat/USDC) configured in settings. When omitted
  // the default cap applies. Must be a positive number within sensible bounds.
  maxTradeAmount: z
    .number()
    .finite()
    .gt(0, "Maximum trade amount must be greater than 0")
    .lte(MAX_TRADE_AMOUNT_LIMIT, `Maximum trade amount must be at most ${MAX_TRADE_AMOUNT_LIMIT}`)
    .optional(),
});

type Quote = z.infer<typeof quoteRequestSchema> & {
  quoteId: string;
  price: number;
  assetAmount: string;
  fiatAmount: string;
  total: number;
  fee: number;
  slippageBps: number;
  quotedAt: number;
  expiresAt: number;
  maxTradeAmount: number;
  exceedsMaxTradeAmount: boolean;
};

const quotes = new Map<string, Quote>();

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = quoteRequestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid trade request",
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 }
    );
  }

  const request = parsed.data;

  // The connected wallet network must match the network the selected asset
  // lives on. Block submission and surface both networks so the client can
  // offer a switch-network or cancel action without losing the form.
  const walletNetwork = req.headers.get("x-wallet-network")?.trim();
  if (walletNetwork && walletNetwork !== request.network) {
    return NextResponse.json(
      {
        error: `Asset ${request.asset} is on ${request.network}, but your wallet is connected to ${walletNetwork}`,
        status: "network-mismatch",
        assetNetwork: request.network,
        walletNetwork,
        actions: ["switch-network", "cancel"],
        // Preserve the entered form so the client can retry after switching.
        amount: request.amount,
        inputMode: request.inputMode,
        asset: request.asset,
        direction: request.direction,
      },
      { status: 409 }
    );
  }

  const price = REFERENCE_PRICES[request.asset];

  if (price === undefined) {
    return NextResponse.json(
      { error: `No market available for ${request.asset} right now` },
      { status: 503 }
    );
  }

  // Percentage-of-holding entry: derive the asset amount from the selected
  // holding balance, respecting asset precision and rejecting insufficient
  // funds before a quote is issued.
  let entered = Number(request.amount);
  if (request.percent !== undefined) {
    const holding = request.balances?.asset !== undefined ? Number(request.balances.asset) : null;
    if (holding === null) {
      return NextResponse.json(
        {
          error: "Invalid trade request",
          issues: [
            {
              path: "percent",
              message: "A holding balance is required to size a trade by percentage",
            },
          ],
        },
        { status: 400 }
      );
    }
    const derived = roundTo((holding * Number(request.percent)) / 100, ASSET_DECIMALS);
    if (derived > holding) {
      return NextResponse.json(
        {
          error: "Invalid trade request",
          issues: [{ path: "percent", message: "Insufficient funds for the selected percentage" }],
        },
        { status: 400 }
      );
    }
    entered = derived;
  }

  // Derive the counterpart amount from the current quote so both fields stay
  // synchronized. Fiat is rounded to 2 decimals; asset keeps stroop precision.
  const assetAmount =
    request.percent !== undefined
      ? entered
      : request.inputMode === "asset"
        ? entered
        : roundTo(entered / price, ASSET_DECIMALS);
  const fiatAmount =
    request.percent !== undefined
      ? roundTo(entered * price, FIAT_DECIMALS)
      : request.inputMode === "fiat"
        ? entered
        : roundTo(entered * price, FIAT_DECIMALS);

  if (assetAmount < MIN_AMOUNT || fiatAmount < MIN_AMOUNT) {
    return NextResponse.json(
      {
        error: "Invalid trade request",
        issues: [{ path: "amount", message: `Amount must be at least ${MIN_AMOUNT}` }],
      },
      { status: 400 }
    );
  }

  const total = assetAmount * price;
  const maxTradeAmount = request.maxTradeAmount ?? DEFAULT_MAX_TRADE_AMOUNT;
  const exceedsMaxTradeAmount = total > maxTradeAmount;
  const now = Date.now();
  const quote: Quote = {
    ...request,
    quoteId: crypto.randomUUID(),
    price,
    assetAmount: formatAmount(assetAmount, ASSET_DECIMALS),
    fiatAmount: formatAmount(fiatAmount, FIAT_DECIMALS),
    total,
    fee: total * FEE_RATE,
    slippageBps: SLIPPAGE_BPS,
    quotedAt: now,
    expiresAt: now + QUOTE_TTL_MS,
    maxTradeAmount,
    exceedsMaxTradeAmount,
  };
  quotes.set(quote.quoteId, quote);

  return NextResponse.json(toResponse(quote), { status: 200 });
}

export async function GET(req: NextRequest) {
  const quoteId = req.nextUrl.searchParams.get("quoteId");
  // The active account the client is currently reviewing with. When supplied,
  // a mismatch against the account the quote was issued for invalidates the
  // review so the client must request a fresh quote before signing.
  const activeWallet = req.nextUrl.searchParams.get("wallet");

  if (!quoteId) {
    return NextResponse.json({ error: "Missing quoteId parameter" }, { status: 400 });
  }

  const quote = quotes.get(quoteId);

  if (!quote) {
    return NextResponse.json({ error: "Quote not found" }, { status: 404 });
  }

  if (activeWallet && activeWallet !== quote.wallet) {
    // The active account changed since this review was created. Drop the
    // stale quote so it cannot be reused and tell the client which account
    // the review now belongs to.
    quotes.delete(quoteId);
    return NextResponse.json(
      {
        error: "Active account changed since this review was created",
        status: "account-changed",
        previousWallet: quote.wallet,
        activeWallet,
        // Preserve the entered amount so the client can re-quote without
        // retyping, but never reuse the old quote's derived figures.
        amount: quote.amount,
        inputMode: quote.inputMode,
        asset: quote.asset,
        direction: quote.direction,
        network: quote.network,
      },
      { status: 409 }
    );
  }

  if (Date.now() >= quote.expiresAt) {
    quotes.delete(quoteId);
    return NextResponse.json(
      { error: "Quote has expired", status: "expired" },
      { status: 410 }
    );
  }

  return NextResponse.json(toResponse(quote), { status: 200 });
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function formatAmount(value: number, decimals: number): string {
  return roundTo(value, decimals).toFixed(decimals);
}

/**
 * Describe the trailing exit threshold control for the review step.
 *
 * When execution is unsupported the control is reported as unavailable with
 * an explanatory message so the UI can disable it rather than silently drop
 * the user's configured threshold.
 */
function describeTrailingExit(thresholdPct?: number) {
  if (!TRAILING_EXIT_SUPPORTED) {
    return {
      supported: false,
      available: false,
      thresholdPct: thresholdPct ?? null,
      minPct: MIN_TRAILING_THRESHOLD_PCT,
      maxPct: MAX_TRAILING_THRESHOLD_PCT,
      behavior:
        "Closes the position if price retraces the set percentage from its peak.",
      message: "Trailing exit execution is not available yet.",
    };
  }

  return {
    supported: true,
    available: true,
    thresholdPct: thresholdPct ?? null,
    minPct: MIN_TRAILING_THRESHOLD_PCT,
    maxPct: MAX_TRAILING_THRESHOLD_PCT,
    behavior:
      "Closes the position if price retraces the set percentage from its peak.",
    message: null,
  };
}

/**
 * Estimate the balances a user will hold after the proposed trade.
 *
 * BUY  — spend fiat (total + fee), receive the asset.
 * SELL — spend the asset, receive fiat (total - fee).
 *
 * Any missing balance input is reported as `null` with an `unavailable`
 * label so the review step can render it as an estimate rather than a
 * confirmed figure.
 */
function estimateBalances(quote: Quote) {
  const beforeAsset = quote.balances?.asset !== undefined ? Number(quote.balances.asset) : null;
  const beforeFiat = quote.balances?.fiat !== undefined ? Number(quote.balances.fiat) : null;

  const assetDelta = quote.direction === "BUY" ? Number(quote.assetAmount) : -Number(quote.assetAmount);
  const fiatDelta =
    quote.direction === "BUY" ? -(quote.total + quote.fee) : quote.total - quote.fee;

  const afterAsset = beforeAsset === null ? null : roundTo(beforeAsset + assetDelta, ASSET_DECIMALS);
  const afterFiat = beforeFiat === null ? null : roundTo(beforeFiat + fiatDelta, FIAT_DECIMALS);

  return {
    asset: {
      symbol: quote.asset,
      before: beforeAsset === null ? null : formatAmount(beforeAsset, ASSET_DECIMALS),
      after: afterAsset === null ? null : formatAmount(afterAsset, ASSET_DECIMALS),
      delta: formatAmount(assetDelta, ASSET_DECIMALS),
      label: beforeAsset === null ? "unavailable" : "estimate",
    },
    fiat: {
      symbol: "USDC",
      before: beforeFiat === null ? null : formatAmount(beforeFiat, FIAT_DECIMALS),
      after: afterFiat === null ? null : formatAmount(afterFiat, FIAT_DECIMALS),
      delta: formatAmount(fiatDelta, FIAT_DECIMALS),
      label: beforeFiat === null ? "unavailable" : "estimate",
    },
  };
}

/**
 * Describe the decimal precision supported for the selected asset and the
 * rounding that will be applied to the derived counterpart amount, so the
 * client can disclose it before the user confirms the trade.
 */
function describePrecision(quote: Quote) {
  const entered = Number(quote.amount);
  const enteredDecimals = countDecimals(quote.amount);
  const derivedDecimals = quote.inputMode === "asset" ? FIAT_DECIMALS : ASSET_DECIMALS;
  const derivedAmount = quote.inputMode === "asset" ? quote.fiatAmount : quote.assetAmount;
  const derivedSymbol = quote.inputMode === "asset" ? "USDC" : quote.asset;
  const exactDerived = quote.inputMode === "asset" ? entered * quote.price : entered / quote.price;
  const rounded = roundTo(exactDerived, derivedDecimals);
  const wasRounded = Math.abs(exactDerived - rounded) > 1e-12;

  return {
    asset: quote.asset,
    assetDecimals: ASSET_DECIMALS,
    fiatDecimals: FIAT_DECIMALS,
    enteredDecimals,
    derived: {
      symbol: derivedSymbol,
      decimals: derivedDecimals,
      amount: derivedAmount,
      rounded: wasRounded,
      note: wasRounded
        ? `${derivedSymbol} amount rounded to ${derivedDecimals} decimal places`
        : null,
    },
  };
}

function countDecimals(value: string): number {
  const dot = value.indexOf(".");
  return dot === -1 ? 0 : value.length - dot - 1;
}

function toResponse(quote: Quote) {
  return {
    quoteId: quote.quoteId,
    asset: quote.asset,
    direction: quote.direction,
    inputMode: quote.inputMode,
    amount: quote.amount,
    network: quote.network,
    wallet: quote.wallet,
    percent: quote.percent,
    price: quote.price,
    assetAmount: quote.assetAmount,
    fiatAmount: quote.fiatAmount,
    price: quote.price,
    total: quote.total,
    fee: quote.fee,
    slippageBps: quote.slippageBps,
    quotedAt: quote.quotedAt,
    expiresAt: quote.expiresAt,
    precision: describePrecision(quote),
    maxTradeAmount: quote.maxTradeAmount,
    exceedsMaxTradeAmount: quote.exceedsMaxTradeAmount,
    balances: estimateBalances(quote),
    trailingExit: describeTrailingExit(quote.trailingExitThresholdPct),
  };
}
