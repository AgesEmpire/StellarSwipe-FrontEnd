/** @jest-environment jsdom */

import "@testing-library/jest-dom";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrKey } from "@stellar/stellar-sdk";
import { toCanvas } from "qrcode";
import { WalletBalanceOverview } from "@/components/wallet/WalletBalanceOverview";
import { WalletIdentityCard } from "@/components/wallet/WalletIdentityCard";

jest.mock("qrcode", () => ({ toCanvas: jest.fn().mockResolvedValue(undefined) }));

const first = StrKey.encodeEd25519PublicKey(Buffer.alloc(32, 4));
const second = StrKey.encodeEd25519PublicKey(Buffer.alloc(32, 5));
const originalFetch = Object.getOwnPropertyDescriptor(globalThis, "fetch");

afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
  if (originalFetch) Object.defineProperty(globalThis, "fetch", originalFetch);
  else Reflect.deleteProperty(globalThis, "fetch");
});

it("previews the selected public identity before exposing a download", async () => {
  const fillText = jest.fn();
  jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    fillRect: jest.fn(), fillText, drawImage: jest.fn(),
  } as unknown as CanvasRenderingContext2D);
  jest.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,example");

  render(<WalletIdentityCard wallets={[{ publicKey: first }, { publicKey: second, nickname: "Private nickname" }]} network="Testnet" />);
  expect(screen.queryByRole("link", { name: "Download identity card" })).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Wallet for identity card"), { target: { value: second } });
  fireEvent.click(screen.getByRole("button", { name: "Preview identity card" }));
  expect(await screen.findByRole("img", { name: `QR identity card for ${second} on Testnet` })).toBeInTheDocument();
  expect(toCanvas).toHaveBeenCalledWith(expect.any(HTMLCanvasElement), second, expect.any(Object));
  expect(fillText.mock.calls.map(([text]) => text)).toEqual([
    "Stellar public address", "Testnet", second.slice(0, 28), second.slice(28),
  ]);
  expect(screen.getByRole("link", { name: "Download identity card" })).toHaveAttribute("download");
  expect(screen.getByText(/Never share a secret key/)).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText("Wallet for identity card"), { target: { value: first } });
  expect(screen.queryByRole("link", { name: "Download identity card" })).not.toBeInTheDocument();
});

it("keeps a healthy wallet row available when a different wallet fails", async () => {
  const request = jest.fn(async (url: string) => {
    const ok = url.endsWith(first);
    return { ok, json: async () => ({ balances: [{ asset_type: "native", balance: "12.5000000" }] }) } as Response;
  });
  Object.defineProperty(globalThis, "fetch", { configurable: true, value: request });
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  render(
    <QueryClientProvider client={client}>
      <WalletBalanceOverview wallets={[{ publicKey: first }, { publicKey: second }]} network="Testnet" />
    </QueryClientProvider>,
  );

  const firstRow = screen.getByRole("row", { name: new RegExp(first) });
  const secondRow = screen.getByRole("row", { name: new RegExp(second) });
  expect(await within(firstRow).findByText("12.5000000")).toBeInTheDocument();
  expect(await within(secondRow).findByText("Unavailable")).toBeInTheDocument();
  expect(within(firstRow).getByText("Testnet")).toBeInTheDocument();
  expect(within(secondRow).getByText("Testnet")).toBeInTheDocument();
  expect(request).toHaveBeenCalledWith(`https://horizon-testnet.stellar.org/accounts/${second}`, expect.any(Object));
});
