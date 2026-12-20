"use client";

import { useQueries } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import type { StellarNetwork } from "@/lib/stellarAddress";
import { loadWalletBalances } from "@/lib/walletBalances";
import type { Wallet } from "@/store/useWalletStore";

export function WalletBalanceOverview({ wallets, network }: { wallets: Wallet[]; network: StellarNetwork }) {
  const balances = useQueries({
    queries: wallets.map(({ publicKey }) => ({
      queryKey: ["connected-wallet-balances", network, publicKey],
      queryFn: ({ signal }: { signal: AbortSignal }) => loadWalletBalances(publicKey, network, signal),
      enabled: network !== "Unknown",
      staleTime: 30_000,
      retry: false,
    })),
  });

  if (wallets.length === 0) return <p className="text-sm text-foreground-muted">Connect a wallet to view balances.</p>;

  return (
    <div className="space-y-3">
      <p className="text-xs text-foreground-muted">
        Compare native balances in XLM. Issued assets and pool shares are shown in their own units when available.
      </p>
      <table className="w-full table-fixed text-left text-sm">
        <caption className="sr-only">Connected wallet balances</caption>
        <thead className="text-xs text-foreground-muted">
          <tr>
            <th scope="col" className="w-1/2 pb-2 pr-2">Public address</th>
            <th scope="col" className="w-1/5 pb-2 pr-2">Network</th>
            <th scope="col" className="pb-2">Balance (XLM)</th>
          </tr>
        </thead>
        <tbody>
          {wallets.map(({ publicKey }, index) => {
            const balance = balances[index];
            return (
              <tr key={publicKey} className="border-t border-border align-top">
                <th scope="row" className="break-all py-2 pr-2 font-mono text-xs font-normal" dir="ltr">{publicKey}</th>
                <td className="break-words py-2 pr-2 text-xs">{network}</td>
                <td className="break-words py-2 text-xs">
                  {network === "Unknown" ? "Unavailable" : balance.isError ? (
                    <>
                      <p>Unavailable</p>
                      <Button variant="outline" size="sm" type="button" onClick={() => void balance.refetch()}>
                        Retry
                      </Button>
                    </>
                  ) : balance.isPending ? "Loading…" : (
                    <>
                      <p className="tabular-nums">{balance.data.native}</p>
                      {balance.data.other.length > 0 && (
                        <details className="mt-1">
                          <summary className="cursor-pointer">Other assets</summary>
                          <ul className="space-y-2 pt-2">
                            {balance.data.other.map((asset) => (
                              <li key={`${asset.code}:${asset.identifier}`}>
                                <p>{asset.amount} {asset.code}</p>
                                <code className="break-all" dir="ltr">{asset.identifier}</code>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
