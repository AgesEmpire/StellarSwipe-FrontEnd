"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { TokenArtwork } from "@/components/TokenArtwork";

export interface TokenOption {
  symbol: string;
  name: string;
  /** Stellar contract / issuer address used for search matching. */
  contractAddress?: string;
  /** Remote logo URL; falls back to a letter avatar when absent. */
  logoUrl?: string | null;
  /** Pre-formatted user balance, e.g. "1,234.56". */
  balance: string;
}

interface TokenSearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tokens: TokenOption[];
  onSelect: (token: TokenOption) => void;
  title?: string;
}

/**
 * #1188 – Token selection modal with real-time fuzzy filtering.
 *
 * - Search input is autofocused when the modal opens.
 * - Matches token name, symbol or contract address (subsequence fuzzy match).
 * - Arrow keys move the active result, Enter selects it, Escape closes.
 * - Shows an empty state when nothing matches.
 */
export function TokenSearchModal({
  open,
  onOpenChange,
  tokens,
  onSelect,
  title = "Select a token",
}: TokenSearchModalProps) {
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLUListElement>(null);

  const results = React.useMemo(() => filterTokens(tokens, query), [tokens, query]);

  // Reset query/selection each time the modal opens and focus the search input.
  React.useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(id);
  }, [open]);

  // Keep the active index in range as the result set shrinks.
  React.useEffect(() => {
    setActiveIndex((i) => (i >= results.length ? 0 : i));
  }, [results.length]);

  // Keep the active option scrolled into view.
  React.useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(
      `[data-index="${activeIndex}"]`
    );
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const token = results[activeIndex];
      if (token) {
        onSelect(token);
        onOpenChange(false);
      }
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 flex max-h-[80vh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-xl border bg-background p-4 shadow-lg"
          aria-describedby={undefined}
        >
          <div className="flex items-center justify-between gap-2">
            <Dialog.Title className="text-sm font-semibold">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent"
                aria-label="Close token search"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="flex items-center gap-2 rounded-lg border bg-muted/30 px-3">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls="token-search-results"
              aria-activedescendant={
                results[activeIndex] ? `token-option-${activeIndex}` : undefined
              }
              aria-label="Search tokens by name, symbol or contract address"
              placeholder="Search name, symbol or address…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleKeyDown}
              autoFocus
              className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/60"
            />
          </div>

          {results.length === 0 ? (
            <div
              role="status"
              className="flex flex-col items-center justify-center gap-1 px-4 py-10 text-center"
            >
              <p className="text-sm font-semibold">No tokens found</p>
              <p className="text-xs text-muted-foreground">
                No tokens match &ldquo;{query}&rdquo;. Try a different name, symbol or
                address.
              </p>
            </div>
          ) : (
            <ul
              ref={listRef}
              id="token-search-results"
              role="listbox"
              aria-label="Tokens"
              className="flex-1 overflow-y-auto overscroll-contain"
            >
              {results.map((token, index) => (
                <li
                  key={`${token.symbol}-${token.contractAddress ?? token.name}`}
                  id={`token-option-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={index === activeIndex}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => {
                    onSelect(token);
                    onOpenChange(false);
                  }}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm transition-colors",
                    index === activeIndex ? "bg-accent" : "hover:bg-accent/60"
                  )}
                >
                  <TokenArtwork
                    src={token.logoUrl ?? undefined}
                    symbol={token.symbol}
                    size={28}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{token.symbol}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {token.name}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                    {token.balance}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Case-insensitive subsequence match, used for fuzzy token filtering. */
export function fuzzyMatch(query: string, text: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  let qi = 0;
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] === q[qi]) qi++;
  }
  return qi === q.length;
}

/** Filters tokens by name, symbol or contract address. */
export function filterTokens(tokens: TokenOption[], query: string): TokenOption[] {
  const trimmed = query.trim();
  if (!trimmed) return tokens;
  return tokens.filter(
    (token) =>
      fuzzyMatch(trimmed, token.symbol) ||
      fuzzyMatch(trimmed, token.name) ||
      (token.contractAddress ? fuzzyMatch(trimmed, token.contractAddress) : false)
  );
}
