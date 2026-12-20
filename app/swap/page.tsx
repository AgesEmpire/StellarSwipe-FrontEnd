import { SwapCard } from "@/components/SwapCard";
import type { Token } from "@/components/TokenSearchModal";

const TOKENS: Token[] = [
  { symbol: "XLM", name: "Stellar Lumens", address: "native", balance: 1250 },
  {
    symbol: "USDC",
    name: "USD Coin",
    address: "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN",
    balance: 320.5,
  },
  {
    symbol: "AQUA",
    name: "Aquarius",
    address: "GBNZILSTVQZ4R7IKQDGHYGY2QXL5QOFJYQMXPKWRRM5PAV7Y4M67AQUA",
    balance: 9800,
  },
  {
    symbol: "yXLM",
    name: "Ultra Stellar yXLM",
    address: "GARDNV3Q7YGT4AKSDF25LT32YSCCW4EV22Y2TV3I2PU2MMXJTEDL5T55",
    balance: 0,
  },
];

export default function SwapPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="mb-6 text-center text-2xl font-bold text-foreground">
        Swap
      </h1>
      <SwapCard tokens={TOKENS} />
    </main>
  );
}
