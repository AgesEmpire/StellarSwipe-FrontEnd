"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface TokenArtworkProps {
  /** Remote image URL for the token logo/artwork. */
  src?: string | null;
  /**
   * Ticker symbol or name of the token (e.g. "XLM", "USDC").
   * Used for alt text and the letter-based fallback.
   * Pass an empty string for purely decorative usage.
   */
  symbol: string;
  /** Pixel size in the layout. Defaults to 32. */
  size?: number;
  /** Additional classes forwarded to the outer container. */
  className?: string;
  /**
   * Load eagerly with high fetch priority. Use for above-the-fold artwork;
   * everything else is lazy-loaded.
   */
  priority?: boolean;
  /** next/image quality (1–100). Defaults to 75. */
  quality?: number;
}

/**
 * TokenArtwork — #564 image loading fallback for token logos and artwork.
 *
 * - Reserves stable dimensions before the remote image loads to avoid CLS.
 * - Shows a shimmer skeleton while loading.
 * - Falls back to a coloured circle with the token's first letter when the
 *   image is missing or errors.
 * - Alt text reflects the token symbol, or is empty for decorative contexts.
 */
export function TokenArtwork({
  src,
  symbol,
  size = 32,
  className,
  quality = 75,
  priority = false,
}: TokenArtworkProps) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">(
    src ? "loading" : "error"
  );

  // Reset when the artwork URL changes so a new image gets its own placeholder.
  useEffect(() => {
    setStatus(src ? "loading" : "error");
  }, [src]);

  const isDecorative = symbol === "";
  const letter = symbol ? symbol.slice(0, 1).toUpperCase() : "?";
  const bgColor = deriveHslColor(symbol);

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full",
        className
      )}
      style={{ width: size, height: size }}
      aria-hidden={isDecorative || undefined}
    >
      {/* Skeleton shimmer while loading */}
      {status === "loading" && (
        <span
          className="skeleton-shimmer absolute inset-0 rounded-full bg-muted"
          aria-hidden="true"
        />
      )}

      {/* Remote token image */}
      {src && status !== "error" && (
        <Image
          src={src}
          alt={isDecorative ? "" : `${symbol} token logo`}
          width={size}
          height={size}
          quality={quality}
          className={cn(
            "rounded-full object-cover transition-opacity duration-200",
            status === "loaded" ? "opacity-100" : "opacity-0"
          )}
          priority={priority}
          loading={priority ? undefined : "lazy"}
          onLoad={() => setStatus("loaded")}
          onError={() => setStatus("error")}
          sizes={`${size}px`}
        />
      )}

      {/* Identicon fallback on error / missing src */}
      {status === "error" && (
        <span
          className="relative flex h-full w-full items-center justify-center rounded-full select-none"
          style={{ background: bgColor }}
          aria-hidden={isDecorative || undefined}
        >
          <Identicon seed={symbol || "?"} size={size} />
          {/* Keep the letter as a subtle center mark for quick recognition */}
          <span
            className="pointer-events-none absolute font-semibold text-white/90 drop-shadow-sm"
            style={{ fontSize: Math.max(size * 0.32, 8) }}
          >
            {letter}
          </span>
        </span>
      )}
    </span>
  );
}

/**
 * Deterministic geometric identicon rendered as inline SVG — a 5x5 grid
 * mirrored left/right (classic GitHub-style identicon), seeded from the
 * token symbol so the same token always produces the same pattern.
 */
function Identicon({ seed, size }: { seed: string; size: number }) {
  const hash = hashString(seed);
  const cols = 5;
  const rows = 5;
  const half = Math.ceil(cols / 2);
  const cell = size / cols;
  const hue = ((hash % 360) + 360) % 360;
  const fill = `hsl(${hue}, 65%, 72%)`;
  const cells: { x: number; y: number }[] = [];

  let bits = hash;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < half; x++) {
      bits = (bits * 1103515245 + 12345) & 0x7fffffff;
      const on = bits % 2 === 0;
      if (!on) continue;
      cells.push({ x, y });
      const mirroredX = cols - 1 - x;
      if (mirroredX !== x) cells.push({ x: mirroredX, y });
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="absolute inset-0"
      role="presentation"
    >
      <rect width={size} height={size} fill="transparent" />
      {cells.map((c, i) => (
        <rect
          key={i}
          x={c.x * cell}
          y={c.y * cell}
          width={cell}
          height={cell}
          fill={fill}
          opacity={0.9}
        />
      ))}
    </svg>
  );
}

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = value.charCodeAt(i) + ((hash << 5) - hash);
    hash |= 0;
  }
  return hash;
}

interface FavoriteStarButtonProps {
  /** Whether the pair is currently in the watchlist. */
  isFavorite: boolean;
  /** Called when the user toggles the favorite state. */
  onToggle: () => void;
  /** Accessible name of the pair, e.g. "XLM/USDC". */
  pairLabel: string;
  /** Additional classes forwarded to the button. */
  className?: string;
}

/**
 * FavoriteStarButton — accessible star toggle for token pair rows and the
 * swap card header. Exposes `aria-pressed` so assistive tech can announce
 * the current watchlist state.
 */
export function FavoriteStarButton({
  isFavorite,
  onToggle,
  pairLabel,
  className,
}: FavoriteStarButtonProps) {
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        event.preventDefault();
        onToggle();
      }}
      aria-pressed={isFavorite}
      aria-label={
        isFavorite
          ? `Remove ${pairLabel} from watchlist`
          : `Add ${pairLabel} to watchlist`
      }
      title={isFavorite ? "Remove from watchlist" : "Add to watchlist"}
      className={cn(
        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors",
        "hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isFavorite ? "text-amber-400" : "text-muted-foreground",
        className
      )}
    >
      <Star
        className="h-4 w-4"
        fill={isFavorite ? "currentColor" : "none"}
        aria-hidden="true"
      />
    </button>
  );
}

/** Deterministic HSL colour derived from a symbol string. */
function deriveHslColor(symbol: string): string {
  if (!symbol) return "hsl(220, 14%, 46%)";
  let hash = 0;
  for (let i = 0; i < symbol.length; i++) {
    hash = symbol.charCodeAt(i) + ((hash << 5) - hash);
    hash |= 0;
  }
  const hue = ((hash % 360) + 360) % 360;
  return `hsl(${hue}, 60%, 38%)`;
}
