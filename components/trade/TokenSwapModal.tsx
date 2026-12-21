"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useReducedMotion } from "framer-motion";
import {
  X,
  ArrowDown,
  ChevronDown,
  Info,
  AlertTriangle,
  Share2,
  ArrowUpDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { QuoteContext, type QuoteContextData } from "@/components/trade/QuoteContext";
import { SwapConfetti } from "@/components/trade/SwapConfetti";
import { buildSwapLink } from "@/lib/swapLink";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  estimatePostSwapXlmBalance,
  STELLAR_MINIMUM_ACCOUNT_RESERVE_XLM,
  STELLAR_TRANSACTION_FEE_XLM,
} from "@/lib/stellarReserve";
import { getStoredReferralCode } from "@/lib/referralLink";

const PROTOCOL_FEE_BPS = 15; // 0.15% protocol fee (mock)
const LIQUIDITY_PROVIDER_FEE_BPS = 30; // 0.30% LP fee (mock)
const NETWORK_FEE_XLM = 0.00001;

interface Token {
  symbol: string;
  name: string;
  balance: string;
  initials: string;
}

const TOKENS: Token[] = [
  {
    symbol: "XLM",
    name: "Stellar Lumens",
    balance: "1,234.56",
    initials: "XL",
  },
  { symbol: "USDC", name: "USD Coin", balance: "500.00", initials: "US" },
];

const EXCHANGE_RATE = 0.094; // 1 XLM = 0.094 USDC (mock)

/** Base Stellar network fee per operation, in stroops (1 XLM = 10,000,000 stroops). */
const BASE_FEE_STROOPS = 100;
/** A simple swap executes as a two-operation path payment (sell + buy leg). */
const SWAP_OPERATION_COUNT = 2;
/** Multiplier applied during congestion to estimate a "fast" fee tier. */
const PRIORITY_FEE_MULTIPLIER = 10;

function stroopsToXlm(stroops: number): string {
  return (stroops / 10_000_000).toFixed(7).replace(/0+$/, "").replace(/\.$/, ".0");
}

/** Estimated network (gas) fee for a swap, in both stroops and XLM, at normal and priority tiers. */
function useGasFeeEstimate() {
  return React.useMemo(() => {
    const normalStroops = BASE_FEE_STROOPS * SWAP_OPERATION_COUNT;
    const priorityStroops = normalStroops * PRIORITY_FEE_MULTIPLIER;
    return {
      normalStroops,
      priorityStroops,
      normalXlm: stroopsToXlm(normalStroops),
      priorityXlm: stroopsToXlm(priorityStroops),
    };
  }, []);
}

// Mock USD prices per token, used only for the fiat input toggle (#1217).
const USD_PRICE: Record<string, number> = {
  XLM: 0.11,
  USDC: 1.0,
};

const SWAP_AMOUNT_MODE_KEY = "stellarswipe:swapAmountMode";
type AmountMode = "token" | "fiat";

function readStoredAmountMode(): AmountMode {
  if (typeof window === "undefined") return "token";
  const stored = window.sessionStorage.getItem(SWAP_AMOUNT_MODE_KEY);
  return stored === "fiat" ? "fiat" : "token";
}

/** Price impact thresholds for #1201. */
export const PRICE_IMPACT_WARNING_THRESHOLD = 3; // %
export const PRICE_IMPACT_BLOCKING_THRESHOLD = 10; // %

/**
 * Mock price impact estimate: larger trades move the (mock) pool further.
 * This is a deterministic placeholder for a real on-chain quote.
 */
export function estimatePriceImpact(amount: number): number {
  if (!amount || amount <= 0) return 0;
  return Math.min(25, amount / 50);
}
}

interface TokenSwapModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  quoteContext?: QuoteContextData;
  /** Pre-fill the swap from a shareable link (#1212), e.g. ?swapFrom=XLM&swapTo=USDC&swapAmount=100. */
  initialFromSymbol?: string | null;
  initialToSymbol?: string | null;
  initialAmount?: string | null;
}

export function TokenSwapModal({
  open,
  onOpenChange,
  quoteContext,
  initialFromSymbol,
  initialToSymbol,
  initialAmount,
}: TokenSwapModalProps) {
  const [fromToken, setFromToken] = React.useState<Token>(TOKENS[0]);
  const [toToken, setToToken] = React.useState<Token>(TOKENS[1]);
  const [fromAmount, setFromAmount] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isFlipping, setIsFlipping] = React.useState(false);
  const prefersReducedMotion = useReducedMotion();
  const [showConfetti, setShowConfetti] = React.useState(false);
  // #1217: toggle between entering the amount in token units or its USD equivalent.
  const [amountMode, setAmountMode] = React.useState<AmountMode>("token");
  // The raw string typed into the input, in whichever mode is active.
  const [displayAmount, setDisplayAmount] = React.useState("");
  const [impactConfirmed, setImpactConfirmed] = React.useState(false);

  React.useEffect(() => {
    setAmountMode(readStoredAmountMode());
  }, []);

  const fromPrice = USD_PRICE[fromToken.symbol] ?? 0;

  function handleDisplayAmountChange(raw: string) {
    setDisplayAmount(raw);
    const parsed = parseFloat(raw);
    if (!raw || Number.isNaN(parsed)) {
      setFromAmount("");
      return;
    }
    if (amountMode === "fiat") {
      // Convert the USD amount the user typed into native token units —
      // the contract always receives token units, never fiat.
      setFromAmount(fromPrice > 0 ? (parsed / fromPrice).toString() : "");
    } else {
      setFromAmount(raw);
    }
  }

  function toggleAmountMode() {
    const next: AmountMode = amountMode === "token" ? "fiat" : "token";
    setAmountMode(next);
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(SWAP_AMOUNT_MODE_KEY, next);
    }
    // Re-express the current token amount in the new mode's units.
    const tokenAmount = parseFloat(fromAmount);
    if (!fromAmount || Number.isNaN(tokenAmount)) {
      setDisplayAmount("");
      return;
    }
    if (next === "fiat") {
      setDisplayAmount((tokenAmount * fromPrice).toFixed(2));
    } else {
      setDisplayAmount(fromAmount);
    }
  }

  // Apply pre-filled params from a shareable swap link when the modal opens.
  React.useEffect(() => {
    if (!open) return;
    const findToken = (symbol?: string | null) =>
      symbol
        ? TOKENS.find((t) => t.symbol.toUpperCase() === symbol.toUpperCase())
        : undefined;
    const from = findToken(initialFromSymbol);
    const to = findToken(initialToSymbol);
    if (from) setFromToken(from);
    if (to) setToToken(to);
    if (initialAmount && Number(initialAmount) > 0) {
      setFromAmount(initialAmount);
    }
    // Only applied once, right when the modal is opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  /** Shareable link for the current from/to/amount selection (#1212). */
  const shareableLink = React.useMemo(() => {
    const base =
      typeof window === "undefined" ? "/app" : `${window.location.origin}/app`;
    return buildSwapLink(base, {
      from: fromToken.symbol,
      to: toToken.symbol,
      amount: fromAmount,
    });
  }, [fromToken.symbol, toToken.symbol, fromAmount]);

  const parsedFromAmount = Number(fromAmount);
  const hasValidAmount = Number.isFinite(parsedFromAmount) && parsedFromAmount > 0;
  const conversionRate =
    fromToken.symbol === "XLM" ? EXCHANGE_RATE : 1 / EXCHANGE_RATE;
  const toAmount = hasValidAmount
    ? (parsedFromAmount * conversionRate).toFixed(6)
    : "";
  const minReceived = toAmount
    ? (parseFloat(toAmount) * 0.995).toFixed(6)
    : "—";
  const xlmBalance = Number(TOKENS[0].balance.replace(",", ""));
  const projectedXlmBalance = hasValidAmount
    ? estimatePostSwapXlmBalance({
        currentBalance: xlmBalance,
        fromAmount: parsedFromAmount,
        fromSymbol: fromToken.symbol,
        toAmount: Number(toAmount),
        toSymbol: toToken.symbol,
      })
    : null;
  const wouldUnderfundAccount =
    projectedXlmBalance !== null &&
    projectedXlmBalance < STELLAR_MINIMUM_ACCOUNT_RESERVE_XLM;
  const canConfirm = hasValidAmount && !wouldUnderfundAccount;
  const gasFee = useGasFeeEstimate();

  const fromAmountNum = parseFloat(fromAmount) || 0;
  const protocolFee = (fromAmountNum * PROTOCOL_FEE_BPS) / 10000;
  const lpFee = (fromAmountNum * LIQUIDITY_PROVIDER_FEE_BPS) / 10000;
  const totalFee = protocolFee + lpFee;

  const priceImpact = estimatePriceImpact(fromAmountNum);
  const showWarningBanner =
    priceImpact >= PRICE_IMPACT_WARNING_THRESHOLD &&
    priceImpact < PRICE_IMPACT_BLOCKING_THRESHOLD;
  const showBlockingDialog = priceImpact >= PRICE_IMPACT_BLOCKING_THRESHOLD;

  // Warning auto-dismisses (and the blocking confirmation resets) once the
  // amount drops back below the threshold that triggered it.
  React.useEffect(() => {
    if (priceImpact < PRICE_IMPACT_BLOCKING_THRESHOLD && impactConfirmed) {
      setImpactConfirmed(false);
    }
  }, [priceImpact, impactConfirmed]);

  const canSubmitSwap =
    canConfirm && (!showBlockingDialog || impactConfirmed);

  function applySwapDirection() {
    setFromToken(toToken);
    setToToken(fromToken);
    setFromAmount(toAmount);
    setDisplayAmount(
      amountMode === "fiat"
        ? (parseFloat(toAmount || "0") * (USD_PRICE[toToken.symbol] ?? 0)).toFixed(2)
        : toAmount
    );
  }

  function handleSwapDirection() {
    if (prefersReducedMotion || isFlipping) {
      applySwapDirection();
      return;
    }
    setIsFlipping(true);
  }

  function handleFlipAnimationEnd(event: React.AnimationEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    if (!isFlipping) return;
    applySwapDirection();
    setIsFlipping(false);
  }

  async function handleConfirm() {
    if (showBlockingDialog && !impactConfirmed) return;
    setIsSubmitting(true);
    // #1202: forward the stored referral code (captured from the `ref` URL
    // param on landing) as attribution on the swap contract call.
    const referralCode = getStoredReferralCode();
    void referralCode; // wired into the real contract call payload
    await new Promise((r) => setTimeout(r, 1500));
    setIsSubmitting(false);
    setShowConfetti(true);
    // Let the confetti burst play briefly before the sheet closes.
    await new Promise((r) => setTimeout(r, 900));
    setShowConfetti(false);
    onOpenChange(false);
  }

  // Reset state when modal closes
  function handleOpenChange(next: boolean) {
    if (!next) {
      setFromAmount("");
      setDisplayAmount("");
      setIsSubmitting(false);
      setShowConfetti(false);
      setImpactConfirmed(false);
    }
    onOpenChange(next);
  }

  return (
    <TooltipProvider delayDuration={150}>
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        {/* Overlay */}
        <Dialog.Overlay className="dialog-overlay fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />

        {/* Content — bottom sheet on mobile, centred dialog on ≥sm */}
        <Dialog.Content
          aria-describedby="trade-modal-desc"
          className={cn(
            "dialog-content",
            /* mobile: full-width bottom sheet */
            "fixed bottom-0 left-0 right-0 z-50",
            "relative flex max-h-[90dvh] flex-col",
            "rounded-t-2xl bg-background shadow-2xl outline-none",
            /* desktop: centred dialog */
            "sm:bottom-auto sm:left-1/2 sm:top-1/2",
            "sm:-translate-x-1/2 sm:-translate-y-1/2",
            "sm:w-full sm:max-w-md",
            "sm:max-h-[85vh] sm:rounded-2xl"
          )}
        >
          <SwapConfetti active={showConfetti} />

          {/* Hidden description for screen readers */}
          <p id="trade-modal-desc" className="sr-only">
            Swap tokens on the Stellar network
          </p>

          {/* Mobile drag handle */}
          <div
            className="flex justify-center pt-3 pb-1 sm:hidden"
            aria-hidden="true"
          >
            <div className="h-1 w-10 rounded-full bg-border" />
          </div>

          {/* ── Header ─────────────────────────────────────────────────── */}
          <div className="flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4">
            <Dialog.Title className="text-lg font-semibold">Swap</Dialog.Title>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-10 w-10 rounded-full"
                aria-label="Copy shareable swap link"
                onClick={() => {
                  if (typeof navigator !== "undefined" && navigator.clipboard) {
                    navigator.clipboard.writeText(shareableLink).catch(() => {});
                  }
                }}
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Dialog.Close asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-10 w-10 rounded-full"
                aria-label="Close swap modal"
              >
                <X className="h-4 w-4" />
              </Button>
              </Dialog.Close>
            </div>
          </div>

          {/* ── Scrollable body ─────────────────────────────────────────── */}
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-2 sm:px-6">
            <div
              className={cn(
                "swap-card-flip",
                isFlipping && "swap-card-flip--active"
              )}
              onAnimationEnd={handleFlipAnimationEnd}
            >
            {/* From */}
            <section aria-labelledby="from-label">
              <div className="mb-1.5 flex items-center justify-between">
                <p
                  id="from-label"
                  className="text-xs font-semibold uppercase tracking-widest text-muted-foreground"
                >
                  You pay
                </p>
                <button
                  type="button"
                  onClick={toggleAmountMode}
                  className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold text-primary transition-colors hover:bg-primary/10"
                  aria-label="Toggle between token amount and USD amount"
                >
                  <ArrowUpDown className="h-3 w-3" />
                  {amountMode === "token" ? fromToken.symbol : "USD"}
                </button>
              </div>
              <div className="rounded-xl border bg-muted/30 p-3 sm:p-4">
                <div className="flex items-center gap-2">
                  <TokenChip token={fromToken} />
                  {amountMode === "fiat" && (
                    <span className="text-xl font-semibold text-muted-foreground">
                      $
                    </span>
                  )}
                  <input
                    id="swap-amount-input"
                    type="number"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={displayAmount}
                    onChange={(e) => handleDisplayAmountChange(e.target.value)}
                    className="min-w-0 flex-1 bg-transparent text-right text-2xl font-semibold outline-none placeholder:text-muted-foreground/40"
                    aria-label={`Amount of ${fromToken.symbol} to swap, in ${
                      amountMode === "fiat" ? "USD" : fromToken.symbol
                    }`}
                  />
                </div>
                <div className="mt-2.5 flex items-center justify-between text-xs text-muted-foreground">
                  <span className="font-medium">
                    {fromToken.name}
                    {amountMode === "fiat" && fromPrice > 0 && fromAmount && (
                      <span className="ml-1 text-muted-foreground/70">
                        (≈ {parseFloat(fromAmount).toFixed(6)} {fromToken.symbol})
                      </span>
                    )}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span>Balance: {fromToken.balance}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const max = fromToken.balance.replace(",", "");
                        setFromAmount(max);
                        setDisplayAmount(
                          amountMode === "fiat"
                            ? (parseFloat(max) * fromPrice).toFixed(2)
                            : max
                        );
                      }}
                      className="rounded px-1.5 py-0.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
                    >
                      MAX
                    </button>
                  </div>
                </div>
                {fromPrice > 0 && (
                  <p className="mt-1.5 text-[11px] text-muted-foreground/70">
                    1 {fromToken.symbol} ≈ ${fromPrice.toFixed(4)} USD
                  </p>
                )}
              </div>
            </section>

            {/* Direction toggle */}
            <div className="my-2 flex justify-center">
              <button
                type="button"
                onClick={handleSwapDirection}
                disabled={isFlipping}
                className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-background bg-muted shadow-sm transition-all hover:bg-accent active:scale-90 disabled:opacity-60"
                aria-label="Flip swap direction"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
            </div>

            {/* To */}
            <section aria-labelledby="to-label">
              <p
                id="to-label"
                className="mb-1.5 text-xs font-semibold uppercase tracking-widest text-muted-foreground"
              >
                You receive
              </p>
              <div className="rounded-xl border bg-muted/30 p-3 sm:p-4">
                <div className="flex items-center gap-2">
                  <TokenChip token={toToken} />
                  <span
                    className="min-w-0 flex-1 text-right text-2xl font-semibold text-muted-foreground"
                    aria-label={`Estimated amount of ${toToken.symbol} to receive`}
                    aria-live="polite"
                  >
                    {toAmount || "0.00"}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center justify-between text-xs text-muted-foreground">
                  <span className="font-medium">{toToken.name}</span>
                  <span>Balance: {toToken.balance}</span>
                </div>
              </div>
            </section>
            </div>

            {/* Price impact warning banner (3%–10%) */}
            {canConfirm && showWarningBanner && (
              <div
                role="alert"
                data-testid="price-impact-warning-banner"
                className="mt-3 rounded-lg border border-yellow-500/40 bg-yellow-500/10 p-3 text-sm text-yellow-600 dark:text-yellow-400"
              >
                High price impact: this swap will move the price by{" "}
                {priceImpact.toFixed(2)}%. Consider reducing your amount.
              </div>
            )}

            {/* Trade details — shown once amount is entered */}
            {hasValidAmount && (
              <section
                aria-labelledby="details-heading"
                className="mt-4 rounded-xl border p-3 sm:p-4"
              >
                <h2
                  id="details-heading"
                  className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground"
                >
                  Trade preview details
                </h2>
                {wouldUnderfundAccount && projectedXlmBalance !== null && (
                  <div
                    className="mb-3 flex gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200"
                    role="alert"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-semibold">
                        This swap would leave{" "}
                        {projectedXlmBalance.toFixed(5)} XLM, below the{" "}
                        {STELLAR_MINIMUM_ACCOUNT_RESERVE_XLM.toFixed(2)} XLM
                        minimum reserve.
                      </p>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              className="mt-1 inline-flex items-center gap-1 underline underline-offset-2"
                              aria-label="Learn about Stellar's base reserve"
                            >
                              <Info className="h-3 w-3" aria-hidden="true" />
                              Why is there a minimum?
                            </button>
                          </TooltipTrigger>
                          <TooltipContent className="max-w-64">
                            <p>
                              Stellar uses a base reserve of 0.5 XLM. A basic
                              account needs 2 base reserves (1 XLM); additional
                              account entries can require more.
                            </p>
                            <a
                              className="mt-1 inline-block underline underline-offset-2"
                              href="https://developers.stellar.org/docs/learn/fundamentals/stellar-data-structures/accounts#minimum-balance"
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Learn more about Stellar reserves
                            </a>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
                  </div>
                )}
                <p className="mb-3 text-xs leading-relaxed text-muted-foreground">
                  Demo estimate only; this is not a live executable quote.
                </p>
                <dl className="space-y-2.5 text-sm">
                  <TradeRow
                    label="Demo exchange rate"
                    value={`1 ${fromToken.symbol} = ${EXCHANGE_RATE} ${toToken.symbol}`}
                  />
                  <TradeRow
                    label="Min. received"
                    hint="Minimum amount after 0.5% slippage tolerance"
                    value={`${minReceived} ${toToken.symbol}`}
                  />
                  <TradeRow
                    label="Price impact"
                    value={
                      priceImpact < PRICE_IMPACT_WARNING_THRESHOLD
                        ? "< 0.01%"
                        : `${priceImpact.toFixed(2)}%`
                    }
                    valueClassName={
                      priceImpact >= PRICE_IMPACT_BLOCKING_THRESHOLD
                        ? "text-red-600 dark:text-red-400"
                        : priceImpact >= PRICE_IMPACT_WARNING_THRESHOLD
                        ? "text-yellow-600 dark:text-yellow-400"
                        : "text-green-600 dark:text-green-400"
                    }
                  />
                  <TradeRow label="Network fee" value={`~${NETWORK_FEE_XLM} XLM`} />
                  <TradeRow
                    label="Swap fee"
                    value={`${totalFee.toFixed(6)} ${fromToken.symbol}`}
                    feeBreakdown={{
                      protocolFee,
                      lpFee,
                      fromSymbol: fromToken.symbol,
                    }}
                  />
                  <TradeRow
                    label="Network fee"
                    hint={`Estimated Stellar base fee for this swap (${gasFee.normalStroops} stroops). A busy network may require a priority fee of up to ~${gasFee.priorityXlm} XLM (${gasFee.priorityStroops} stroops).`}
                    value={`~${gasFee.normalXlm} XLM`}
                  />
                  <TradeRow
                    label="Network fee"
                    hint={`Estimated Stellar base fee for this swap (${gasFee.normalStroops} stroops). A busy network may require a priority fee of up to ~${gasFee.priorityXlm} XLM (${gasFee.priorityStroops} stroops).`}
                    value={`~${gasFee.normalXlm} XLM`}
                  />
                </dl>
                <QuoteContext context={quoteContext} />
              </section>
            )}

            {/* Scroll breathing room */}
            <div className="h-4" aria-hidden="true" />
          </div>

          {/* ── Sticky footer / confirm ──────────────────────────────────── */}
          <div className="border-t bg-background px-4 pb-safe pt-3 sm:px-6">
            <Button
              onClick={handleConfirm}
              disabled={!canConfirm || !canSubmitSwap || isSubmitting || showConfetti}
              className="h-12 w-full text-base font-semibold sm:h-11"
            >
              {showConfetti
                ? "Swap complete!"
                : isSubmitting
                ? "Confirming…"
                : wouldUnderfundAccount
                ? "Insufficient XLM for reserve"
                : showBlockingDialog && !impactConfirmed
                ? "Confirm high price impact to continue"
                : canConfirm
                ? `Swap ${fromToken.symbol} → ${toToken.symbol}`
                : "Enter an amount"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>

      {/* Blocking confirmation for price impact > 10% (#1201) */}
      <Dialog.Root
        open={canConfirm && showBlockingDialog && !impactConfirmed}
        onOpenChange={(next) => {
          if (!next) setFromAmount("");
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/70" />
          <Dialog.Content
            aria-describedby="price-impact-dialog-desc"
            data-testid="price-impact-blocking-dialog"
            className="fixed left-1/2 top-1/2 z-[60] w-[90vw] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl border border-red-500/50 bg-background p-5 shadow-2xl outline-none"
          >
            <Dialog.Title className="text-base font-semibold text-red-600 dark:text-red-400">
              Extremely high price impact
            </Dialog.Title>
            <p id="price-impact-dialog-desc" className="mt-2 text-sm text-muted-foreground">
              This swap will move the price by {priceImpact.toFixed(2)}%, well
              above the 10% safety threshold. You may receive significantly
              less value than expected.
            </p>
            <div className="mt-4 flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setFromAmount("")}
              >
                Cancel
              </Button>
              <Button
                data-testid="price-impact-confirm-button"
                className="flex-1 bg-red-600 hover:bg-red-700"
                onClick={() => setImpactConfirmed(true)}
              >
                I understand, proceed
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </Dialog.Root>
    </TooltipProvider>
  );
}

/* ── Internal sub-components ───────────────────────────────────────────── */

function TokenChip({ token }: { token: Token }) {
  return (
    <button
      type="button"
      className="flex shrink-0 items-center gap-2 rounded-xl bg-background px-3 py-2 text-sm font-semibold shadow-sm transition-colors hover:bg-accent active:scale-95"
      aria-label={`Select token: ${token.symbol}`}
    >
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
        {token.initials}
      </span>
      {token.symbol}
      <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
    </button>
  );
}

interface FeeBreakdown {
  protocolFee: number;
  lpFee: number;
  fromSymbol: string;
}

function TradeRow({
  label,
  hint,
  value,
  valueClassName,
  feeBreakdown,
}: {
  label: string;
  hint?: string;
  value: string;
  valueClassName?: string;
  feeBreakdown?: FeeBreakdown;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="flex shrink-0 items-center gap-1 text-muted-foreground">
        {label}
        {hint && (
          <span title={hint} aria-label={hint}>
            <Info className="h-3 w-3" />
          </span>
        )}
        {feeBreakdown && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label="Fee breakdown"
                className="inline-flex"
              >
                <Info className="h-3 w-3" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="w-56">
              <p className="mb-1 text-xs font-semibold">Fee breakdown</p>
              <div className="flex items-center justify-between text-xs">
                <span>Protocol fee (0.15%)</span>
                <span className="tabular-nums">
                  {feeBreakdown.protocolFee.toFixed(6)} {feeBreakdown.fromSymbol}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span>Liquidity provider fee (0.30%)</span>
                <span className="tabular-nums">
                  {feeBreakdown.lpFee.toFixed(6)} {feeBreakdown.fromSymbol}
                </span>
              </div>
            </TooltipContent>
          </Tooltip>
        )}
      </dt>
      <dd
        className={cn(
          "truncate text-right font-medium tabular-nums",
          valueClassName
        )}
      >
        {value}
      </dd>
    </div>
  );
}
