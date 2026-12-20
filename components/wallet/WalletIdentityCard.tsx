"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import type { StellarNetwork } from "@/lib/stellarAddress";
import { isWalletIdentity, renderWalletIdentityCard } from "@/lib/walletIdentity";
import type { Wallet } from "@/store/useWalletStore";

export function WalletIdentityCard({ wallets, network }: { wallets: Wallet[]; network: StellarNetwork }) {
  const selectId = useId();
  const [selected, setSelected] = useState("");
  const [preview, setPreview] = useState<{ address: string; network: StellarNetwork; source: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const address = wallets.some((wallet) => wallet.publicKey === selected)
    ? selected : wallets[0]?.publicKey ?? "";
  const currentPreview = preview?.address === address && preview.network === network ? preview : null;

  async function generate() {
    setBusy(true);
    setError("");
    setPreview(undefined);
    try {
      const source = await renderWalletIdentityCard(address, network);
      setPreview({ address, network, source });
    } catch {
      setError("The identity card could not be created. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (wallets.length === 0) return <p className="text-sm text-foreground-muted">Connect a wallet to create an identity card.</p>;

  return (
    <div className="space-y-3">
      <div className="grid gap-1">
        <label htmlFor={selectId} className="text-xs font-medium">Wallet for identity card</label>
        <select id={selectId} value={address} disabled={busy} onChange={(event) => {
          setSelected(event.target.value);
          setPreview(undefined);
          setError("");
        }} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm">
          {wallets.map(({ publicKey }) => (
            <option key={publicKey} value={publicKey}>{publicKey}</option>
          ))}
        </select>
      </div>
      <p className="text-xs text-foreground-muted">
        Verify the public address and network before sharing. Never share a secret key or recovery phrase.
      </p>
      {network === "Unknown" && <p className="text-sm text-foreground-muted">Wallet network unavailable.</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="button" size="sm" disabled={busy || !isWalletIdentity(address, network)} onClick={generate}>
        {busy ? "Generating…" : "Preview identity card"}
      </Button>
      {currentPreview && (
        <figure className="space-y-3">
          {/* A client-generated PNG is also the download, so it needs no image optimization. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={currentPreview.source} alt={`QR identity card for ${address} on ${network}`}
            width={480} height={420} className="max-w-full rounded-lg border border-border" />
          <Button asChild size="sm" variant="outline">
            <a href={currentPreview.source} download="stellar-wallet-identity.png">Download identity card</a>
          </Button>
        </figure>
      )}
    </div>
  );
}
