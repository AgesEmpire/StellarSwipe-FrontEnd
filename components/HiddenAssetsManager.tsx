"use client";

import { useState } from "react";
import { Eye, EyeOff, Info, ChevronDown, ChevronUp } from "lucide-react";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { usePortfolioVisibility } from "@/hooks/usePortfolioVisibility";
import { usePortfolioStore } from "@/store/usePortfolioStore";
import { cn } from "@/lib/utils";

/**
 * Collapsible panel that lets users manage which assets are visible in their
 * personal portfolio summary.
 *
 * Visibility is a local preference only — hiding an asset does not remove or
 * alter any on-chain trustlines.
 */
export function HiddenAssetsManager({ className }: { className?: string }) {
  const { assets } = usePortfolioStore();
  const { hidden, hideAsset, showAsset, isHidden } = usePortfolioVisibility();
  const [expanded, setExpanded] = useState(false);

  const hiddenCount = hidden.length;

  return (
    <Card className={cn("w-full", className)}>
      <CardHeader className="pb-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left"
          aria-expanded={expanded}
          aria-controls="hidden-assets-panel"
        >
          <div className="flex items-center gap-2">
            <EyeOff size={15} className="text-foreground-muted shrink-0" aria-hidden="true" />
            <span className="text-sm font-medium text-foreground">
              Asset visibility
            </span>
            {hiddenCount > 0 && (
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-400">
                {hiddenCount} hidden
              </span>
            )}
          </div>
          {expanded ? (
            <ChevronUp size={15} className="text-foreground-muted" aria-hidden="true" />
          ) : (
            <ChevronDown size={15} className="text-foreground-muted" aria-hidden="true" />
          )}
        </button>
      </CardHeader>

      {expanded && (
        <CardContent id="hidden-assets-panel" className="pt-0">
          {/* Disclaimer */}
          <div className="mb-3 flex gap-2 rounded-lg bg-sky-500/10 p-3 text-xs text-sky-300">
            <Info size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p>
              Hiding an asset only affects your personal portfolio view. It does{" "}
              <strong>not</strong> remove or modify any on-chain trustlines — your
              funds remain untouched.
            </p>
          </div>

          {assets.length === 0 ? (
            <p className="text-center text-xs text-foreground-muted py-3">
              No assets in your portfolio yet.
            </p>
          ) : (
            <ul className="space-y-2" role="list" aria-label="Portfolio assets">
              {assets.map((asset) => {
                const hidden = isHidden(asset.symbol);
                return (
                  <li
                    key={asset.symbol}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          "h-2.5 w-2.5 shrink-0 rounded-full",
                          hidden && "opacity-30"
                        )}
                        style={{ backgroundColor: asset.color }}
                        aria-hidden="true"
                      />
                      <span
                        className={cn(
                          "text-sm font-medium text-foreground truncate",
                          hidden && "text-foreground-muted line-through"
                        )}
                      >
                        {asset.name}
                      </span>
                      <span className="text-xs text-foreground-muted shrink-0">
                        {asset.symbol}
                      </span>
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        hidden ? showAsset(asset.symbol) : hideAsset(asset.symbol)
                      }
                      aria-label={
                        hidden
                          ? `Restore ${asset.name} to portfolio view`
                          : `Hide ${asset.name} from portfolio view`
                      }
                      className="h-7 gap-1.5 px-2 text-xs"
                    >
                      {hidden ? (
                        <>
                          <Eye size={12} aria-hidden="true" />
                          Restore
                        </>
                      ) : (
                        <>
                          <EyeOff size={12} aria-hidden="true" />
                          Hide
                        </>
                      )}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      )}
    </Card>
  );
}
