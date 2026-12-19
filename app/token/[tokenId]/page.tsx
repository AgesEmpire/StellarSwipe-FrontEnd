"use client";

import { useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Globe2 } from "lucide-react";
import {
  getIssuerStatus,
  getNetworkLabel,
  isValidIssuerAddress,
  shortenAddress,
  groupAddress,
  type TradeAssetInfo,
} from "@/lib/assetIssuer";
import { PageTransition } from "@/components/PageTransition";
import { CopyButton } from "@/components/ui/copy-button";

/**
 * Token Detail Page (#1214).
 *
 * Route: /token/[tokenId], where tokenId is "CODE" (native XLM) or
 * "CODE-ISSUER" (any other asset), e.g. "USDC-GA5Z...OTHER".
 *
 * Shows the asset's code, issuer account and network so a user can verify
 * exactly which asset they're looking at before trading it — reusing the
 * same issuer-identity logic already used in trade review (#806).
 */
function parseTokenId(tokenId: string | undefined): TradeAssetInfo | null {
  if (!tokenId) return null;
  const decoded = decodeURIComponent(tokenId);
  const dashIndex = decoded.indexOf("-");
  if (dashIndex === -1) {
    return { code: decoded, issuer: null };
  }
  const code = decoded.slice(0, dashIndex);
  const issuer = decoded.slice(dashIndex + 1);
  if (!code || !issuer) return null;
  return { code, issuer };
}

export default function TokenDetailPage() {
  const router = useRouter();
  const params = useParams();
  const tokenId = params?.tokenId as string | undefined;

  const asset = useMemo(() => parseTokenId(tokenId), [tokenId]);
  const network =
    (process.env.NEXT_PUBLIC_STELLAR_NETWORK as string | undefined) ??
    "PUBLIC";
  const networkLabel = getNetworkLabel(network);

  const pageUrl = useMemo(() => {
    const path = `/token/${encodeURIComponent(tokenId ?? "")}`;
    if (typeof window === "undefined") return path;
    return `${window.location.origin}${path}`;
  }, [tokenId]);

  if (!asset) {
    return (
      <PageTransition>
        <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-4 bg-gray-950">
          <p className="text-center text-red-500">
            Unrecognized token identifier.
          </p>
          <button
            onClick={() => router.back()}
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            Go Back
          </button>
        </main>
      </PageTransition>
    );
  }

  const status = getIssuerStatus(asset);
  const issuer = asset.issuer?.trim() ?? "";

  return (
    <PageTransition>
      <main className="flex min-h-screen flex-col gap-6 p-4 sm:gap-8 sm:p-8 bg-gray-950 w-full max-w-2xl mx-auto">
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Go back to previous page"
        >
          <ArrowLeft size={16} className="rtl-flip" />
          Back
        </button>

        <section
          className="flex flex-wrap items-center justify-between gap-2"
          aria-label="Share token detail page"
        >
          <h1 className="text-lg font-semibold text-foreground font-mono">
            {asset.code}
          </h1>
          <CopyButton value={pageUrl} label="Copy token link" showValueOnError />
        </section>

        <section
          aria-labelledby="token-issuer-heading"
          className="rounded-lg border border-gray-800 bg-gray-900 p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="token-issuer-heading"
              className="text-xs font-semibold uppercase tracking-widest text-muted-foreground"
            >
              Issuer information
            </h2>
            <span
              className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium"
              data-testid="token-network-badge"
            >
              <Globe2 className="h-3 w-3" aria-hidden="true" />
              <span className="sr-only">Network: </span>
              {networkLabel}
            </span>
          </div>

          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Asset code</dt>
            <dd className="text-right font-mono font-semibold">{asset.code}</dd>

            <dt className="text-muted-foreground">Issuer</dt>
            <dd className="flex min-w-0 items-center justify-end gap-1.5">
              {status === "native" && <span>Native asset (no issuer)</span>}
              {(status === "known" || status === "invalid") && (
                <span
                  className="truncate font-mono select-all"
                  title={issuer}
                  aria-label={`Issuer address ${groupAddress(issuer)}`}
                >
                  {shortenAddress(issuer)}
                </span>
              )}
              {status === "missing" && (
                <span className="text-amber-600 dark:text-amber-400">
                  Not available
                </span>
              )}
            </dd>

            <dt className="text-muted-foreground">Network</dt>
            <dd className="text-right">{networkLabel}</dd>
          </dl>

          {status === "invalid" && (
            <p
              role="alert"
              className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1.5 text-xs text-amber-700 dark:text-amber-300"
            >
              This issuer address does not look like a valid Stellar account
              ({groupAddress(issuer)}). Verify before trading.
            </p>
          )}
          {status !== "invalid" && issuer && !isValidIssuerAddress(issuer) && (
            <p className="sr-only">Issuer address could not be validated.</p>
          )}
        </section>
      </main>
    </PageTransition>
  );
}
