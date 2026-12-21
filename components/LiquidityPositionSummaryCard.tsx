import React from 'react';
import TokenArtwork from './TokenArtwork';
import { Skeleton } from './ui/skeleton';

export interface LiquidityPosition {
  id: string;
  tokenA: {
    symbol: string;
    name?: string;
    logo?: string;
  };
  tokenB: {
    symbol: string;
    name?: string;
    logo?: string;
  };
  depositedA: string;
  depositedB: string;
  currentValueUsd: number;
  unclaimedFeesUsd: number;
}

export interface LiquidityPositionSummaryCardProps {
  positions: LiquidityPosition[];
  loading?: boolean;
  onWithdraw?: (position: LiquidityPosition) => void;
  onAddMore?: (position: LiquidityPosition) => void;
  onAddLiquidity?: () => void;
  className?: string;
}

const formatUsd = (value: number): string => {
  if (!Number.isFinite(value)) return '$0.00';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
};

const formatAmount = (value: string): string => {
  const num = Number(value);
  if (!Number.isFinite(num)) return value;
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 6,
  }).format(num);
};

const PositionSkeleton: React.FC = () => (
  <div className="rounded-xl border border-gray-200 dark:border-gray-700 p-4">
    <div className="flex items-center gap-3">
      <div className="flex -space-x-2">
        <Skeleton className="h-8 w-8 rounded-full" />
        <Skeleton className="h-8 w-8 rounded-full" />
      </div>
      <Skeleton className="h-5 w-28" />
    </div>
    <div className="mt-4 grid grid-cols-2 gap-4">
      <div className="space-y-2">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-4 w-24" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-4 w-24" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-4 w-24" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-4 w-24" />
      </div>
    </div>
    <div className="mt-4 flex gap-2">
      <Skeleton className="h-9 flex-1 rounded-lg" />
      <Skeleton className="h-9 flex-1 rounded-lg" />
    </div>
  </div>
);

const LiquidityPositionSummaryCard: React.FC<LiquidityPositionSummaryCardProps> = ({
  positions,
  loading = false,
  onWithdraw,
  onAddMore,
  onAddLiquidity,
  className = '',
}) => {
  const hasPositions = positions && positions.length > 0;

  return (
    <section
      className={`rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 shadow-sm ${className}`}
      aria-label="Liquidity positions summary"
    >
      <header className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
          Your Liquidity Positions
        </h2>
        {!loading && hasPositions && (
          <span className="text-sm text-gray-500 dark:text-gray-400">
            {positions.length} active
          </span>
        )}
      </header>

      {loading ? (
        <div className="space-y-4" aria-busy="true" aria-live="polite">
          <PositionSkeleton />
          <PositionSkeleton />
        </div>
      ) : !hasPositions ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 dark:border-gray-700 px-6 py-10 text-center">
          <p className="text-base font-medium text-gray-900 dark:text-gray-100">
            No active liquidity positions
          </p>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Provide liquidity to a pool to start earning fees.
          </p>
          <button
            type="button"
            onClick={onAddLiquidity}
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900"
          >
            Add Liquidity
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {positions.map((position) => (
            <div
              key={position.id}
              className="rounded-xl border border-gray-200 dark:border-gray-700 p-4"
            >
              <div className="flex items-center gap-3">
                <div className="flex -space-x-2">
                  <TokenArtwork
                    token={position.tokenA}
                    size={32}
                    className="rounded-full ring-2 ring-white dark:ring-gray-900"
                  />
                  <TokenArtwork
                    token={position.tokenB}
                    size={32}
                    className="rounded-full ring-2 ring-white dark:ring-gray-900"
                  />
                </div>
                <span className="text-base font-semibold text-gray-900 dark:text-gray-100">
                  {position.tokenA.symbol} / {position.tokenB.symbol}
                </span>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    Deposited {position.tokenA.symbol}
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-gray-900 dark:text-gray-100">
                    {formatAmount(position.depositedA)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    Deposited {position.tokenB.symbol}
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-gray-900 dark:text-gray-100">
                    {formatAmount(position.depositedB)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    Current Value
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-gray-900 dark:text-gray-100">
                    {formatUsd(position.currentValueUsd)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    Unclaimed Fees
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-green-600 dark:text-green-400">
                    {formatUsd(position.unclaimedFeesUsd)}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => onWithdraw?.(position)}
                  className="flex-1 rounded-lg border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 transition hover:bg-gray-50 dark:hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  Withdraw
                </button>
                <button
                  type="button"
                  onClick={() => onAddMore?.(position)}
                  className="flex-1 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900"
                >
                  Add More
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

export default LiquidityPositionSummaryCard;