"use client";

import { useState } from "react";
import { ArrowDownUp, ChevronDown } from "lucide-react";
import { TokenSearchModal, type Token } from "@/components/TokenSearchModal";
import { cn } from "@/lib/utils";

const FLIP_MS = 500;

interface SwapCardProps {
  tokens: Token[];
}

interface Side {
  token: Token;
  amount: string;
}

/** Swap card that flips in 3D when the pair direction is reversed (#1186). */
export function SwapCard({ tokens }: SwapCardProps) {
  const [from, setFrom] = useState<Side>({ token: tokens[0], amount: "" });
  const [to, setTo] = useState<Side>({
    token: tokens[1] ?? tokens[0],
    amount: "",
  });
  const [flipping, setFlipping] = useState(false);
  const [picker, setPicker] = useState<"from" | "to" | null>(null);

  function swapSides() {
    setFrom(to);
    setTo(from);
  }

  function reverse() {
    if (flipping) return;
    const reduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      swapSides();
      return;
    }
    // Rotate to edge-on, swap while invisible, then rotate back.
    setFlipping(true);
    window.setTimeout(() => {
      swapSides();
      setFlipping(false);
    }, FLIP_MS / 2);
  }

  function renderField(label: string, side: Side, which: "from" | "to") {
    const set = which === "from" ? setFrom : setTo;
    return (
      <div className="rounded-lg border border-border bg-surface-high/20 p-3">
        <label
          htmlFor={`swap-${which}`}
          className="text-xs text-foreground-muted"
        >
          {label}
        </label>
        <div className="mt-1 flex items-center gap-2">
          <input
            id={`swap-${which}`}
            inputMode="decimal"
            placeholder="0.0"
            value={side.amount}
            onChange={(e) =>
              set({ ...side, amount: e.target.value.replace(/[^0-9.]/g, "") })
            }
            className="min-w-0 flex-1 bg-transparent text-xl text-foreground focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setPicker(which)}
            aria-label={`Select ${label.toLowerCase()} token, current ${side.token.symbol}`}
            className="flex min-h-11 items-center gap-1 rounded-full border border-border px-3 text-sm font-medium text-foreground hover:bg-surface-high/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
          >
            {side.token.symbol}
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-1 text-xs text-foreground-muted">
          Balance: {side.token.balance.toLocaleString()}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md [perspective:1000px]">
      <div
        data-testid="swap-card"
        className={cn(
          "space-y-2 rounded-2xl border border-border bg-background p-4 shadow-lg motion-safe:transition-transform motion-safe:duration-[250ms] motion-safe:ease-in-out",
          flipping && "[transform:rotateX(90deg)]",
        )}
      >
        {renderField("From", from, "from")}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={reverse}
            aria-label="Reverse swap direction"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border bg-background text-foreground hover:bg-surface-high/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
          >
            <ArrowDownUp className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {renderField("To", to, "to")}
      </div>

      <TokenSearchModal
        open={picker !== null}
        tokens={tokens}
        onClose={() => setPicker(null)}
        onSelect={(token) => {
          if (picker === "from") setFrom((s) => ({ ...s, token }));
          else if (picker === "to") setTo((s) => ({ ...s, token }));
          setPicker(null);
        }}
      />
    </div>
  );
}
