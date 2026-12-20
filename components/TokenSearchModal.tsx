"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Token {
  symbol: string;
  name: string;
  address: string;
  logoUrl?: string;
  balance: number;
}

interface TokenSearchModalProps {
  open: boolean;
  tokens: Token[];
  onSelect: (token: Token) => void;
  onClose: () => void;
}

/** Subsequence fuzzy score; lower is better, -1 means no match. */
function fuzzyScore(query: string, target: string): number {
  const q = query.toLowerCase();
  const t = target.toLowerCase();
  if (t.startsWith(q)) return 0;
  const idx = t.indexOf(q);
  if (idx >= 0) return 1 + idx;
  let ti = 0;
  let gaps = 0;
  for (const ch of q) {
    const found = t.indexOf(ch, ti);
    if (found < 0) return -1;
    gaps += found - ti;
    ti = found + 1;
  }
  return 100 + gaps;
}

export function filterTokens(tokens: Token[], query: string): Token[] {
  const q = query.trim();
  if (!q) return tokens;
  return tokens
    .map((token) => {
      const scores = [token.symbol, token.name, token.address]
        .map((field) => fuzzyScore(q, field))
        .filter((s) => s >= 0);
      return { token, score: scores.length ? Math.min(...scores) : -1 };
    })
    .filter((r) => r.score >= 0)
    .sort((a, b) => a.score - b.score)
    .map((r) => r.token);
}

/** Token selection modal with fuzzy search and keyboard navigation (#1188). */
export function TokenSearchModal({
  open,
  tokens,
  onSelect,
  onClose,
}: TokenSearchModalProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const results = useMemo(() => filterTokens(tokens, query), [tokens, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    inputRef.current?.focus();
  }, [open]);

  useEffect(() => setActiveIndex(0), [query]);

  if (!open) return null;

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && results[activeIndex]) {
      e.preventDefault();
      onSelect(results[activeIndex]);
    } else if (e.key === "Escape") {
      onClose();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Select a token"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="w-full max-w-md rounded-xl border border-border bg-background shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-border p-4">
          <h2 className="text-base font-semibold text-foreground">
            Select a token
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex min-h-11 min-w-11 items-center justify-center rounded-md text-foreground-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="p-4">
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, symbol or address"
            aria-label="Search tokens"
            role="combobox"
            aria-expanded="true"
            aria-controls="token-search-results"
            aria-activedescendant={
              results[activeIndex] ? `token-option-${activeIndex}` : undefined
            }
            className="w-full rounded-md border border-border bg-surface-high/20 px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent-primary"
          />
        </div>
        {results.length === 0 ? (
          <p
            className="px-4 pb-6 text-center text-sm text-foreground-muted"
            role="status"
          >
            No tokens match &ldquo;{query}&rdquo;
          </p>
        ) : (
          <ul
            id="token-search-results"
            role="listbox"
            className="max-h-80 overflow-y-auto px-2 pb-2"
          >
            {results.map((token, i) => (
              <li
                key={token.address}
                id={`token-option-${i}`}
                role="option"
                aria-selected={i === activeIndex}
                onClick={() => onSelect(token)}
                onMouseEnter={() => setActiveIndex(i)}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-md px-3 py-2",
                  i === activeIndex
                    ? "bg-surface-high/60"
                    : "hover:bg-surface-high/40",
                )}
              >
                {token.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={token.logoUrl}
                    alt=""
                    className="h-8 w-8 rounded-full"
                  />
                ) : (
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-high text-xs font-bold text-foreground"
                    aria-hidden="true"
                  >
                    {token.symbol.slice(0, 2)}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-foreground">
                    {token.symbol}
                  </span>
                  <span className="block truncate text-xs text-foreground-muted">
                    {token.name}
                  </span>
                </span>
                <span className="text-sm tabular-nums text-foreground">
                  {token.balance.toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
