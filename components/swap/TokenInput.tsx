'use client';

import { useEffect, useState } from 'react';
import { formatUnits } from 'viem';
import { useAccount, useBalance } from 'wagmi';

interface Token {
  address: string;
  symbol: string;
  decimals: number;
  logoURI?: string;
}

interface TokenInputProps {
  token: Token;
  amount: string;
  onAmountChange: (value: string) => void;
  label?: string;
  usdPrice?: number;
  gasReserve?: bigint;
}

const REFRESH_INTERVAL_MS = 30_000;

function formatUsd(value: number): string {
  if (!Number.isFinite(value)) return '$0.00';
  if (value > 0 && value < 0.01) return '<$0.01';
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatBalance(value: bigint, decimals: number): string {
  const formatted = Number(formatUnits(value, decimals));
  if (!Number.isFinite(formatted)) return '0';
  return formatted.toLocaleString('en-US', {
    maximumFractionDigits: 6,
  });
}

export default function TokenInput({
  token,
  amount,
  onAmountChange,
  label = 'You pay',
  usdPrice,
  gasReserve = 0n,
}: TokenInputProps) {
  const { address, isConnected } = useAccount();
  const [refreshKey, setRefreshKey] = useState(0);

  const {
    data: balanceData,
    isLoading,
    refetch,
  } = useBalance({
    address,
    token: token.address as `0x${string}`,
    query: {
      enabled: isConnected && Boolean(address),
      refetchInterval: REFRESH_INTERVAL_MS,
    },
  });

  useEffect(() => {
    if (!isConnected) return;
    const interval = setInterval(() => {
      refetch();
      setRefreshKey((k) => k + 1);
    }, REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isConnected, refetch]);

  const rawBalance = balanceData?.value ?? 0n;
  const decimals = balanceData?.decimals ?? token.decimals;
  const availableBalance =
    rawBalance > gasReserve ? rawBalance - gasReserve : 0n;

  const balanceNumber = Number(formatUnits(rawBalance, decimals));
  const usdEquivalent =
    typeof usdPrice === 'number' && Number.isFinite(usdPrice)
      ? balanceNumber * usdPrice
      : undefined;

  const handleMax = () => {
    if (availableBalance <= 0n) {
      onAmountChange('');
      return;
    }
    onAmountChange(formatUnits(availableBalance, decimals));
  };

  const showSkeleton = isConnected && isLoading && !balanceData;

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-4">
      <div className="mb-2 flex items-center justify-between text-sm text-slate-400">
        <span>{label}</span>
        {isConnected && (
          <button
            type="button"
            onClick={handleMax}
            disabled={showSkeleton || availableBalance <= 0n}
            className="rounded-md bg-slate-700 px-2 py-0.5 text-xs font-semibold text-slate-100 transition hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            MAX
          </button>
        )}
      </div>

      <div className="flex items-center gap-3">
        <input
          type="text"
          inputMode="decimal"
          value={amount}
          onChange={(e) => onAmountChange(e.target.value)}
          placeholder="0.0"
          className="w-full bg-transparent text-2xl font-medium text-white outline-none placeholder:text-slate-600"
        />
        <div className="flex items-center gap-2 rounded-lg bg-slate-800 px-3 py-1.5">
          {token.logoURI && (
            <img
              src={token.logoURI}
              alt={token.symbol}
              className="h-5 w-5 rounded-full"
            />
          )}
          <span className="font-semibold text-white">{token.symbol}</span>
        </div>
      </div>

      {isConnected && (
        <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
          {showSkeleton ? (
            <div className="flex items-center gap-2">
              <div className="h-3 w-24 animate-pulse rounded bg-slate-700" />
              <div className="h-3 w-16 animate-pulse rounded bg-slate-700" />
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span>
                Balance: {formatBalance(rawBalance, decimals)} {token.symbol}
              </span>
              {usdEquivalent !== undefined && (
                <span className="text-slate-500">
                  ({formatUsd(usdEquivalent)})
                </span>
              )}
            </div>
          )}
          <span className="sr-only" data-refresh-key={refreshKey} />
        </div>
      )}
    </div>
  );
}
