import { NextResponse } from "next/server";

export const DEFAULT_MAX_COPY_AMOUNT = 1000;

export interface CopyTradeSignal {
  id: string;
  source: string;
  amount: number;
  asset: string;
  timestamp: string;
  exceedsMaxAmount?: boolean;
}

export function parseMaxCopyAmount(raw: string | null | undefined): number {
  if (raw === null || raw === undefined || raw.trim() === "") {
    return DEFAULT_MAX_COPY_AMOUNT;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_MAX_COPY_AMOUNT;
  }
  return parsed;
}

export function validateMaxCopyAmount(value: unknown): {
  valid: boolean;
  value?: number;
  error?: string;
} {
  const parsed = typeof value === "string" ? Number(value) : value;
  if (typeof parsed !== "number" || !Number.isFinite(parsed)) {
    return { valid: false, error: "Maximum copy amount must be a number." };
  }
  if (parsed <= 0) {
    return { valid: false, error: "Maximum copy amount must be greater than 0." };
  }
  if (parsed > 1_000_000) {
    return { valid: false, error: "Maximum copy amount must not exceed 1,000,000." };
  }
  return { valid: true, value: parsed };
}

function getSignals(): CopyTradeSignal[] {
  return [];
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const maxCopyAmount = parseMaxCopyAmount(url.searchParams.get("maxCopyAmount"));

  const signals = getSignals().map((signal) => ({
    ...signal,
    exceedsMaxAmount: signal.amount > maxCopyAmount,
  }));

  return NextResponse.json({ maxCopyAmount, signals });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body." },
      { status: 400 }
    );
  }

  const maxCopyAmountInput =
    body && typeof body === "object" && "maxCopyAmount" in body
      ? (body as { maxCopyAmount: unknown }).maxCopyAmount
      : undefined;

  const validation = validateMaxCopyAmount(maxCopyAmountInput);
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  return NextResponse.json({ maxCopyAmount: validation.value });
}
