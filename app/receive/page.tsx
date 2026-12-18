import type { Metadata } from "next";
import { ReceiveScreen } from "@/components/wallet/ReceiveScreen";

export const metadata: Metadata = {
  title: "Receive — StellarSwipe",
  description:
    "Show your Stellar public address and QR code to receive assets.",
};

export default function ReceivePage() {
  return (
    <main className="mx-auto max-w-lg">
      <ReceiveScreen />
    </main>
  );
}
