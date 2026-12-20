"use client";

import { useEffect, useMemo, useState } from "react";

const RECENT_ASSETS_STORAGE_KEY = "recent-asset-selections";
const MAX_RECENT_ASSETS = 8;

type RecentAssetsByWallet = Record<string, string[]>;

function readRecentAssetsByWallet(): RecentAssetsByWallet {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(RECENT_ASSETS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const result: RecentAssetsByWallet = {};
    for (const [wallet, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!Array.isArray(value)) continue;
      const assets = value.filter((item): item is string => typeof item === "string" && item.length > 0);
      if (assets.length > 0) result[wallet] = assets.slice(0, MAX_RECENT_ASSETS);
    }
    return result;
  } catch {
    return {};
  }
}

function writeRecentAssetsByWallet(data: RecentAssetsByWallet) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(RECENT_ASSETS_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage failures (quota, privacy mode, cleared data).
  }
}

export default function JournalPage() {
  const [activeWallet, setActiveWallet] = useState<string>("");
  const [recentByWallet, setRecentByWallet] = useState<RecentAssetsByWallet>({});

  useEffect(() => {
    setRecentByWallet(readRecentAssetsByWallet());
  }, []);

  const recentAssets = useMemo(() => {
    if (!activeWallet) return [];
    return recentByWallet[activeWallet] ?? [];
  }, [activeWallet, recentByWallet]);

  const handleSelectAsset = (asset: string) => {
    if (!activeWallet || !asset) return;
    setRecentByWallet((prev) => {
      const existing = prev[activeWallet] ?? [];
      const nextForWallet = [asset, ...existing.filter((item) => item !== asset)].slice(0, MAX_RECENT_ASSETS);
      const next = { ...prev, [activeWallet]: nextForWallet };
      writeRecentAssetsByWallet(next);
      return next;
    });
  };

  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="text-2xl font-semibold">Journal</h1>

      <div className="mt-4">
        <label htmlFor="active-wallet" className="block text-sm font-medium">
          Active wallet
        </label>
        <input
          id="active-wallet"
          value={activeWallet}
          onChange={(event) => setActiveWallet(event.target.value.trim())}
          placeholder="Enter wallet address"
          className="mt-1 w-full rounded border px-3 py-2"
        />
      </div>

      <section className="mt-6">
        <h2 className="text-lg font-medium">Recent assets</h2>
        {!activeWallet ? (
          <p className="mt-2 text-sm text-gray-500">Select a wallet to see its recent assets.</p>
        ) : recentAssets.length === 0 ? (
          <p className="mt-2 text-sm text-gray-500">No recent assets for this wallet yet.</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {recentAssets.map((asset) => (
              <li key={asset}>
                <button
                  type="button"
                  onClick={() => handleSelectAsset(asset)}
                  className="text-left text-sm underline"
                >
                  {asset}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
