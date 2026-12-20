"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

interface Trustline {
  asset: string;
  issuer: string;
  authorized: boolean;
  native?: boolean;
}

interface TrustlineResponse {
  trustlines?: Trustline[];
  error?: string;
}

export default function SettingsPage() {
  const [account, setAccount] = useState<string | null>(null);
  const [trustlines, setTrustlines] = useState<Trustline[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const stored = typeof window !== "undefined" ? window.localStorage.getItem("connectedAccount") : null;
    setAccount(stored);
  }, []);

  const loadTrustlines = useCallback(async (publicKey: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/trustlines?account=${encodeURIComponent(publicKey)}`);
      const data: TrustlineResponse = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || `Failed to load trustlines (${res.status})`);
      }
      setTrustlines(data.trustlines ?? []);
    } catch (err) {
      setTrustlines([]);
      setError(err instanceof Error ? err.message : "Failed to load trustlines");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (account) {
      void loadTrustlines(account);
    }
  }, [account, loadTrustlines]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Account Settings</h1>
        <Link href="/" className="text-sm text-blue-600 hover:underline">
          Back to app
        </Link>
      </div>

      <section className="rounded-lg border p-4">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-medium">Trustlines</h2>
            <p className="text-sm text-gray-500">
              Inspect asset trustlines and start supported trustline management actions.
            </p>
          </div>
          {account && (
            <button
              type="button"
              onClick={() => void loadTrustlines(account)}
              disabled={loading}
              className="rounded border px-3 py-1 text-sm disabled:opacity-50"
            >
              {loading ? "Loading..." : "Refresh"}
            </button>
          )}
        </div>

        {!account && (
          <p className="text-sm text-gray-600">
            Connect an account to inspect its trustlines.
          </p>
        )}

        {account && error && (
          <div role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
            Unable to retrieve trustlines: {error}
          </div>
        )}

        {account && !error && !loading && trustlines.length === 0 && (
          <p className="text-sm text-gray-600">No trustlines found for this account.</p>
        )}

        {account && trustlines.length > 0 && (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b">
                <th className="py-2 pr-4 font-medium">Asset</th>
                <th className="py-2 pr-4 font-medium">Issuer</th>
                <th className="py-2 font-medium">Authorization</th>
              </tr>
            </thead>
            <tbody>
              {trustlines.map((line) => (
                <tr key={`${line.asset}-${line.issuer}`} className="border-b last:border-0">
                  <td className="py-2 pr-4">
                    {line.asset}
                    {line.native && (
                      <span className="ml-2 rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
                        Native
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-4 break-all">
                    {line.native ? "—" : line.issuer}
                  </td>
                  <td className="py-2">
                    {line.native ? (
                      <span className="text-gray-500">Native asset</span>
                    ) : line.authorized ? (
                      <span className="text-green-700">Authorized</span>
                    ) : (
                      <span className="text-amber-700">Not authorized</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
