"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { TokenSwapModal } from "@/components/trade/TokenSwapModal";
import type { QuoteContextData } from "@/components/trade/QuoteContext";

export interface SwapWidgetEmbedProps {
  /** Default token pair label shown on the launcher button, e.g. "XLM → USDC". */
  pairLabel?: string;
  /** Optional quote metadata to surface inside the swap modal. */
  quoteContext?: QuoteContextData;
  /** Compact mode for tight embed surfaces (e.g. a sidebar widget or iframe). */
  compact?: boolean;
  className?: string;
  /** Called whenever the embedded modal's open state changes. */
  onOpenChange?: (open: boolean) => void;
}

/**
 * Self-contained, embeddable swap widget.
 *
 * Designed to be dropped into any page or third-party surface (marketing
 * pages, partner sites via iframe, dashboard widgets) without depending on
 * app-level routing/layout. Manages its own open/close state and can be
 * controlled purely by consumer props — no required app context.
 */
export function SwapWidgetEmbed({
  pairLabel = "XLM → USDC",
  quoteContext,
  compact = false,
  className,
  onOpenChange,
}: SwapWidgetEmbedProps) {
  const [open, setOpen] = React.useState(false);

  const handleOpenChange = React.useCallback(
    (next: boolean) => {
      setOpen(next);
      onOpenChange?.(next);
    },
    [onOpenChange]
  );

  return (
    <div
      className={cn(
        "rounded-2xl border bg-background shadow-sm",
        compact ? "p-3" : "p-4 sm:p-5",
        className
      )}
      data-testid="swap-widget-embed"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            StellarSwipe
          </p>
          <p className={cn("font-semibold", compact ? "text-sm" : "text-base")}>
            {pairLabel}
          </p>
        </div>
        <Button
          size={compact ? "sm" : "default"}
          onClick={() => handleOpenChange(true)}
        >
          Swap
        </Button>
      </div>

      <TokenSwapModal
        open={open}
        onOpenChange={handleOpenChange}
        quoteContext={quoteContext}
      />
    </div>
  );
}
