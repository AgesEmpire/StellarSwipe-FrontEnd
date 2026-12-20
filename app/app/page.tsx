"use client";

import { Suspense, useCallback, useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { SignalFeedServer } from "@/components/signal/SignalFeedServer";
import { SignalCardSkeleton } from "@/components/SignalCardSkeleton";
import { TransactionHistory } from "@/components/history/TransactionHistory";
import { TokenSwapModal } from "@/components/trade/TokenSwapModal";
import { Button } from "@/components/ui/button";

function SignalFeedSkeleton() {
  return (
    <div
      className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6 space-y-4"
      role="status"
      aria-label="Loading signal feed"
    >
      <span className="sr-only">Loading signal feed…</span>
      {Array.from({ length: 3 }).map((_, i) => (
        <SignalCardSkeleton key={i} />
      ))}
    </div>
  );
}

/**
 * Swap entry point whose open/closed state is reflected in the URL
 * (`?swap=open`), so the modal can be deep-linked, shared, or restored
 * on back/forward navigation instead of living only in React state.
 */
function SwapLauncher() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isOpen = searchParams.get("swap") === "open";

  const setOpen = useCallback(
    (open: boolean) => {
      const params = new URLSearchParams(searchParams.toString());
      if (open) {
        params.set("swap", "open");
      } else {
        params.delete("swap");
      }
      const query = params.toString();
      router.push(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  return (
    <div className="rounded-3xl border border-white/10 bg-slate-950/80 p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">Swap tokens</h2>
        <Button onClick={() => setOpen(true)}>Open swap</Button>
      </div>
      <TokenSwapModal open={isOpen} onOpenChange={setOpen} />
    </div>
  );
}

export default function AppPage() {
  const [signalFeedKey] = useState(0);

  return (
    <AppShell>
      <div className="space-y-4">
        <Suspense fallback={null}>
          <SwapLauncher />
        </Suspense>
        <Suspense fallback={<SignalFeedSkeleton />} key={signalFeedKey}>
          <SignalFeedServer />
        </Suspense>
      </div>
      <section className="mt-6" aria-label="Transaction history">
        <TransactionHistory />
      </section>
    </AppShell>
  );
}
