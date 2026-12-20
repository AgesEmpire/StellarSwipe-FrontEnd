"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

export interface TrustlineAsset {
  code: string;
  issuer?: string;
}

export interface Trustline {
  asset: TrustlineAsset;
  balance: string;
  limit?: string;
  authorized?: boolean;
  isNative?: boolean;
}

export interface TrustlineManagerProps {
  /** Connected account public key. When absent, the screen prompts to connect. */
  account?: string;
  /** Optional loader so callers can supply trustlines from their own data layer. */
  loadTrustlines?: (account: string) => Promise<Trustline[]>;
  /** Optional handler for supported trustline management actions. */
  onManage?: (trustline: Trustline) => void;
}

const NATIVE_XLM: Trustline = {
  asset: { code: "XLM" },
  balance: "0",
  isNative: true,
};

async function defaultLoadTrustlines(account: string): Promise<Trustline[]> {
  const response = await fetch(`/api/accounts/${encodeURIComponent(account)}/trustlines`);
  if (!response.ok) {
    throw new Error(`Failed to load trustlines (${response.status})`);
  }
  const data = (await response.json()) as { trustlines?: Trustline[] } | Trustline[];
  return Array.isArray(data) ? data : data.trustlines ?? [];
}

function authorizationLabel(trustline: Trustline): string {
  if (trustline.isNative) return "Native";
  if (trustline.authorized === true) return "Authorized";
  if (trustline.authorized === false) return "Not authorized";
  return "Unknown";
}

export default function TrustlineManager({
  account,
  loadTrustlines,
  onManage,
}: TrustlineManagerProps) {
  const [trustlines, setTrustlines] = useState<Trustline[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loader = useMemo(() => loadTrustlines ?? defaultLoadTrustlines, [loadTrustlines]);

  const fetchTrustlines = useCallback(async () => {
    if (!account) {
      setTrustlines([]);
      setError(null);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const result = await loader(account);
      setTrustlines(result);
    } catch (err) {
      setTrustlines([]);
      setError(err instanceof Error ? err.message : "Unable to retrieve trustlines.");
    } finally {
      setIsLoading(false);
    }
  }, [account, loader]);

  useEffect(() => {
    void fetchTrustlines();
  }, [fetchTrustlines]);

  const issuedTrustlines = trustlines.filter((t) => !t.isNative);
  const nativeTrustline = trustlines.find((t) => t.isNative) ?? NATIVE_XLM;

  if (!account) {
    return (
      <section className="rounded-lg border border-gray-200 p-4">
        <h2 className="text-lg font-semibold">Trustlines</h2>
        <p className="mt-2 text-sm text-gray-600">
          Connect an account to inspect and manage its trustlines.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-gray-200 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Trustlines</h2>
        <button
          type="button"
          onClick={() => void fetchTrustlines()}
          disabled={isLoading}
          className="rounded border border-gray-300 px-3 py-1 text-sm disabled:opacity-50"
        >
          {isLoading ? "Loading…" : "Refresh"}
        </button>
      </div>

      {error ? (
        <div role="alert" className="mt-3 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          <p className="font-medium">Could not retrieve trustlines.</p>
          <p className="mt-1">{error}</p>
          <button
            type="button"
            onClick={() => void fetchTrustlines()}
            className="mt-2 rounded border border-red-300 px-2 py-1 text-xs"
          >
            Retry
          </button>
        </div>
      ) : null}

      {!error && isLoading && trustlines.length === 0 ? (
        <p className="mt-3 text-sm text-gray-600">Loading trustlines…</p>
      ) : null}

      {!error && !isLoading ? (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-600">
                <th className="py-2 pr-4">Asset</th>
                <th className="py-2 pr-4">Issuer</th>
                <th className="py-2 pr-4">Authorization</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-gray-100 bg-gray-50">
                <td className="py-2 pr-4 font-medium">
                  {nativeTrustline.asset.code}
                  <span className="ml-2 rounded bg-gray-200 px-1.5 py-0.5 text-xs text-gray-700">
                    Native
                  </span>
                </td>
                <td className="py-2 pr-4 text-gray-500">—</td>
                <td className="py-2 pr-4">{authorizationLabel(nativeTrustline)}</td>
                <td className="py-2 text-gray-500">—</td>
              </tr>
              {issuedTrustlines.map((trustline, index) => (
                <tr key={`${trustline.asset.code}-${trustline.asset.issuer ?? ""}-${index}`} className="border-b border-gray-100">
                  <td className="py-2 pr-4 font-medium">{trustline.asset.code}</td>
                  <td className="py-2 pr-4 break-all text-gray-600">
                    {trustline.asset.issuer ?? "—"}
                  </td>
                  <td className="py-2 pr-4">{authorizationLabel(trustline)}</td>
                  <td className="py-2">
                    {onManage ? (
                      <button
                        type="button"
                        onClick={() => onManage(trustline)}
                        className="rounded border border-gray-300 px-2 py-1 text-xs"
                      >
                        Manage
                      </button>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
              {issuedTrustlines.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-3 text-gray-500">
                    No issued trustlines found for this account.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
