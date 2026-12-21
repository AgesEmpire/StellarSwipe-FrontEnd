"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAccount, useBalance } from "wagmi";
import { formatUnits, parseUnits } from "viem";

const REFRESH_INTERVAL_MS = 30_000;
const GAS_RESERVE_NATIVE = 0.01;

interface Token {
  symbol: string;
  name: string;
  address: `0x${string}`;
  decimals: number;
  logoURI?: string;
}

interface SwapInterfaceProps {
  tokens?: Token[];
  onSwap?: (params: {
    tokenIn: Token;
    tokenOut: Token;
    amountIn: string;
    amountOut: string;
  }) => void;
}

const DEFAULT_TOKENS: Token[] = [
  {
    symbol: "ETH",
    name: "Ether",
    address: "0x0000000000000000000000000000000000000000",
    decimals: 18,
  },
  {
    symbol: "USDC",
    name: "USD Coin",
    address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
    decimals: 6,
  },
];

function formatAmount(value: number, maxDecimals = 6): string {
  if (!Number.isFinite(value)) return "0";
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}

function formatUsd(value: number): string {
  if (!Number.isFinite(value)) return "$0.00";
  return value.toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function SwapInterface({ tokens = DEFAULT_TOKENS, onSwap }: SwapInterfaceProps) {
  const { address, isConnected } = useAccount();
  const [tokenIn, setTokenIn] = useState<Token>(tokens[0]);
  const [tokenOut, setTokenOut] = useState<Token>(tokens[1]);
  const [amountIn, setAmountIn] = useState("");
  const [amountOut, setAmountOut] = useState("");
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [pricesLoading, setPricesLoading] = useState(false);
  const [balancesLoading, setBalancesLoading] = useState(false);
  const [tokenBalances, setTokenBalances] = useState<Record<string, number>>({});
  const refreshTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const nativeBalance = useBalance({
    address,
    query: { enabled: Boolean(address) },
  });

  const fetchPrices = useCallback(async () => {
    setPricesLoading(true);
    try {
      const symbols = Array.from(new Set([tokenIn.symbol, tokenOut.symbol]));
      const response = await fetch(
        `/api/token-prices?symbols=${encodeURIComponent(symbols.join(","))}`
      );
      if (!response.ok) throw new Error("Failed to fetch prices");
      const data: Record<string, number> = await response.json();
      setPrices((prev) => ({ ...prev, ...data }));
    } catch {
      // Keep previous prices on failure
    } finally {
      setPricesLoading(false);
    }
  }, [tokenIn.symbol, tokenOut.symbol]);

  const fetchTokenBalances = useCallback(async () => {
    if (!address) {
      setTokenBalances({});
      return;
    }
    setBalancesLoading(true);
    try {
      const response = await fetch(
        `/api/wallet-balances?address=${address}&tokens=${encodeURIComponent(
          [tokenIn.address, tokenOut.address].join(",")
        )}`
      );
      if (!response.ok) throw new Error("Failed to fetch balances");
      const data: Record<string, number> = await response.json();
      setTokenBalances(data);
    } catch {
      // Keep previous balances on failure
    } finally {
      setBalancesLoading(false);
    }
  }, [address, tokenIn.address, tokenOut.address]);

  useEffect(() => {
    if (!isConnected) return;
    fetchPrices();
    fetchTokenBalances();

    refreshTimer.current = setInterval(() => {
      fetchPrices();
      fetchTokenBalances();
    }, REFRESH_INTERVAL_MS);

    return () => {
      if (refreshTimer.current) clearInterval(refreshTimer.current);
    };
  }, [isConnected, fetchPrices, fetchTokenBalances]);

  const getBalance = useCallback(
    (token: Token): number => {
      if (!isConnected) return 0;
      if (token.address === "0x0000000000000000000000000000000000000000") {
        return nativeBalance.data
          ? Number(formatUnits(nativeBalance.data.value, nativeBalance.data.decimals))
          : 0;
      }
      return tokenBalances[token.address.toLowerCase()] ?? tokenBalances[token.address] ?? 0;
    },
    [isConnected, nativeBalance.data, tokenBalances]
  );

  const balanceIn = getBalance(tokenIn);
  const balanceOut = getBalance(tokenOut);

  const usdIn = useMemo(() => {
    const price = prices[tokenIn.symbol] ?? 0;
    return balanceIn * price;
  }, [balanceIn, prices, tokenIn.symbol]);

  const usdOut = useMemo(() => {
    const price = prices[tokenOut.symbol] ?? 0;
    return balanceOut * price;
  }, [balanceOut, prices, tokenOut.symbol]);

  const handleMax = () => {
    const available = Math.max(balanceIn - GAS_RESERVE_NATIVE, 0);
    setAmountIn(formatAmount(available, tokenIn.decimals));
  };

  const handleSwap = () => {
    if (!amountIn || !onSwap) return;
    onSwap({ tokenIn, tokenOut, amountIn, amountOut });
  };

  const handleFlip = () => {
    setTokenIn(tokenOut);
    setTokenOut(tokenIn);
    setAmountIn(amountOut);
    setAmountOut(amountIn);
  };

  const isLoading = balancesLoading || pricesLoading;

  return (
    <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <div className="space-y-3">
        <div className="rounded-xl border border-gray-200 p-3 dark:border-gray-700">
          <div className="flex items-center justify-between text-sm text-gray-500">
            <span>You pay</span>
            <button
              type="button"
              onClick={handleMax}
              disabled={!isConnected || balanceIn <= 0}
              className="rounded-md bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-700 hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-gray-800 dark:text-gray-200"
            >
              MAX
            </button>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={amountIn}
              onChange={(e) => setAmountIn(e.target.value)}
              placeholder="0.0"
              className="w-full bg-transparent text-2xl font-medium outline-none"
            />
            <span className="rounded-lg bg-gray-100 px-2 py-1 text-sm font-semibold dark:bg-gray-800">
              {tokenIn.symbol}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
            {isLoading ? (
              <div className="h-4 w-32 animate-pulse rounded bg-gray-200 dark:bg-gray-700" />
            ) : (
              <span>
                Balance: {formatAmount(balanceIn)} {tokenIn.symbol}
                {prices[tokenIn.symbol] ? ` (${formatUsd(usdIn)})` : ""}
              </span>
            )}
          </div>
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={handleFlip}
            className="rounded-full border border-gray-200 p-2 text-gray-500 hover:bg-gray-100 dark:border-gray-700 dark:hover:bg-gray-800"
            aria-label="Swap tokens"
          >
            ⇅
          </button>
        </div>

        <div className="rounded-xl border border-gray-200 p-3 dark:border-gray-700">
          <div className="flex items-center justify-between text-sm text-gray-500">
            <span>You receive</span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={amountOut}
              onChange={(e) => setAmountOut(e.target.value)}
              placeholder="0.0"
              className="w-full bg-transparent text-2xl font-medium outline-none"
            />
            <span className="rounded-lg bg-gray-100 px-2 py-1 text-sm font-semibold dark:bg-gray-800">
              {tokenOut.symbol}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
            {isLoading ? (
              <div className="h-4 w-32 animate-pulse rounded bg-gray-200 dark:bg-gray-700" />
            ) : (
              <span>
                Balance: {formatAmount(balanceOut)} {tokenOut.symbol}
                {prices[tokenOut.symbol] ? ` (${formatUsd(usdOut)})` : ""}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleSwap}
          disabled={!isConnected || !amountIn}
          className="w-full rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isConnected ? "Swap" : "Connect Wallet"}
        </button>
      </div>
    </div>
  );
}
