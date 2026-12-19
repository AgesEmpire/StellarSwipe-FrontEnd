/**
 * Trade form draft persistence and safe summary helpers (#1281).
 *
 * Drafts are stored in localStorage with strict schema validation. Only trade
 * form inputs and quote metadata are stored — no wallet addresses, keys, or
 * other user identifiers.
 */

export const TRADE_DRAFT_STORAGE_KEY = "stellar-trade-draft-v1";

/** Quotes older than this are refreshed before submit. */
export const QUOTE_MAX_AGE_MS = 30_000;

/** Drafts older than this are discarded on load. */
export const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export type DraftOrderType = "LIMIT" | "MARKET";

export interface TradeDraft {
  version: 1;
  orderType: DraftOrderType;
  amount: string;
  limitPrice: string;
  stopLoss: number;
  positionLimit: boolean;
  marketPrice: number;
  quoteUpdatedAt: number;
  savedAt: number;
}

const MAX_FIELD_LENGTH = 32;
const MAX_MARKET_PRICE = 1_000_000_000_000;

function getDefaultStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function isShortNumericString(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (value.length > MAX_FIELD_LENGTH) return false;
  if (!value.trim()) return true;
  const num = Number(value);
  return Number.isFinite(num);
}

function isFiniteTimestamp(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export function hasMeaningfulTradeInput(
  draft: Pick<TradeDraft, "amount" | "limitPrice">
): boolean {
  return draft.amount.trim().length > 0 || draft.limitPrice.trim().length > 0;
}

export function isQuoteExpired(quoteUpdatedAt: number, now = Date.now()): boolean {
  if (!Number.isFinite(quoteUpdatedAt)) return true;
  return now - quoteUpdatedAt >= QUOTE_MAX_AGE_MS;
}

/** Validate unknown stored data and return a safe draft, or null. */
export function parseTradeDraft(raw: unknown): TradeDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Record<string, unknown>;

  if (candidate.version !== 1) return null;
  if (candidate.orderType !== "LIMIT" && candidate.orderType !== "MARKET") return null;
  if (!isShortNumericString(candidate.amount)) return null;
  if (!isShortNumericString(candidate.limitPrice)) return null;

  const marketPrice = candidate.marketPrice;
  if (
    typeof marketPrice !== "number" ||
    !Number.isFinite(marketPrice) ||
    marketPrice <= 0 ||
    marketPrice >= MAX_MARKET_PRICE
  ) {
    return null;
  }

  if (!isFiniteTimestamp(candidate.quoteUpdatedAt)) return null;
  if (!isFiniteTimestamp(candidate.savedAt)) return null;

  const stopLoss =
    typeof candidate.stopLoss === "number" && Number.isFinite(candidate.stopLoss)
      ? Math.min(50, Math.max(1, Math.round(candidate.stopLoss)))
      : 10;

  const draft: TradeDraft = {
    version: 1,
    orderType: candidate.orderType,
    amount: candidate.amount.trim(),
    limitPrice: candidate.limitPrice.trim(),
    stopLoss,
    positionLimit: candidate.positionLimit === true,
    marketPrice,
    quoteUpdatedAt: candidate.quoteUpdatedAt,
    savedAt: candidate.savedAt,
  };

  return hasMeaningfulTradeInput(draft) ? draft : null;
}

export function loadTradeDraft(
  storage: Storage | null = getDefaultStorage(),
  now = Date.now()
): TradeDraft | null {
  if (!storage) return null;

  try {
    const raw = storage.getItem(TRADE_DRAFT_STORAGE_KEY);
    if (!raw) return null;

    const draft = parseTradeDraft(JSON.parse(raw));
    if (!draft || now - draft.savedAt > DRAFT_MAX_AGE_MS) {
      storage.removeItem(TRADE_DRAFT_STORAGE_KEY);
      return null;
    }
    return draft;
  } catch {
    try {
      storage.removeItem(TRADE_DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage cleanup failures.
    }
    return null;
  }
}

export function saveTradeDraft(
  draft: TradeDraft,
  storage: Storage | null = getDefaultStorage()
): boolean {
  if (!storage) return false;

  const safe = parseTradeDraft({
    ...draft,
    amount: draft.amount.slice(0, MAX_FIELD_LENGTH),
    limitPrice: draft.limitPrice.slice(0, MAX_FIELD_LENGTH),
  });
  if (!safe) return false;

  try {
    storage.setItem(TRADE_DRAFT_STORAGE_KEY, JSON.stringify(safe));
    return true;
  } catch {
    return false;
  }
}

export function clearTradeDraft(storage: Storage | null = getDefaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(TRADE_DRAFT_STORAGE_KEY);
  } catch {
    // Storage may be unavailable (private mode, quota) — nothing to clear.
  }
}

/** Only numeric values are shown in the prompt; arbitrary text is never echoed. */
function safeNumericLabel(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_FIELD_LENGTH) return "";
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return "";
  return trimmed;
}

function formatSavedAgo(savedAt: number, now: number): string {
  const elapsed = Math.max(0, now - savedAt);
  const seconds = Math.floor(elapsed / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}

/**
 * Build a short, safe description of a draft for the recovery prompt.
 * Never includes wallet data or raw unvalidated text.
 */
export function describeTradeDraft(draft: TradeDraft, now = Date.now()): string {
  const amount = safeNumericLabel(draft.amount);
  const limitPrice = safeNumericLabel(draft.limitPrice);
  const orderLabel = draft.orderType === "MARKET" ? "Market order" : "Limit order";

  const details: string[] = [orderLabel];
  if (amount) {
    details.push(`for ${amount} XLM`);
  }
  if (draft.orderType === "LIMIT" && limitPrice) {
    details.push(`at ${limitPrice} USDC`);
  }

  return `${details.join(" ")} · saved ${formatSavedAgo(draft.savedAt, now)}`;
}
