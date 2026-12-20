/** @jest-environment jsdom */

import "@testing-library/jest-dom";
import { TextEncoder } from "node:util";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TradeModal } from "@/components/TradeModal";
import { validateTransactionMemo } from "@/lib/trade/transactionMemo";

beforeEach(() => {
  if (typeof globalThis.TextEncoder === "undefined") {
    Object.defineProperty(globalThis, "TextEncoder", { configurable: true, value: TextEncoder });
  }
});
afterEach(cleanup);

it("validates exact text bytes and canonicalizes numeric and hash memos", () => {
  expect(validateTransactionMemo({ type: "text", value: "é".repeat(14) })).toHaveProperty("memo");
  expect(validateTransactionMemo({ type: "text", value: "é".repeat(15) })).toHaveProperty("error");
  expect(validateTransactionMemo({ type: "id", value: "18446744073709551615" })).toHaveProperty("memo");
  expect(validateTransactionMemo({ type: "id", value: "18446744073709551616" })).toHaveProperty("error");
  expect(validateTransactionMemo({ type: "id", value: "0007" })).toHaveProperty("display", "7");
  expect(validateTransactionMemo({ type: "hash", value: "F".repeat(64) })).toHaveProperty("display", "f".repeat(64));
  expect(validateTransactionMemo({ type: "return", value: "f".repeat(63) })).toHaveProperty("error");
});

it("only exposes the editor on memo-capable paths", () => {
  render(<TradeModal open onClose={jest.fn()} />);
  expect(screen.queryByLabelText("Memo type")).not.toBeInTheDocument();
});

it("reviews the exact memo before submission and keeps it after an error", async () => {
  const submitWithMemo = jest.fn().mockRejectedValueOnce(new Error("Cancelled")).mockResolvedValueOnce(undefined);
  const onClose = jest.fn();
  render(<TradeModal open onClose={onClose} submitWithMemo={submitWithMemo} marketPrice={1} />);
  fireEvent.click(screen.getByRole("button", { name: "Market", exact: true }));
  fireEvent.change(screen.getByRole("spinbutton", { name: /amount/i }), { target: { value: "10" } });
  fireEvent.change(screen.getByLabelText("Memo type"), { target: { value: "text" } });
  fireEvent.change(screen.getByLabelText("Memo value"), { target: { value: "  Invoice 7  " } });
  fireEvent.click(screen.getByRole("button", { name: "Review transaction memo" }));
  expect(screen.getByText('"  Invoice 7  "', { normalizer: (value) => value }).textContent).toBe('"  Invoice 7  "');
  expect(submitWithMemo).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Confirm Market Order" }));
  expect(await screen.findByText(/draft is ready to retry/)).toBeInTheDocument();
  expect(submitWithMemo.mock.calls[0][1].value.toString()).toBe("  Invoice 7  ");
  fireEvent.click(screen.getByRole("button", { name: "Confirm Market Order" }));
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(submitWithMemo.mock.calls[1][1].value.toString()).toBe("  Invoice 7  ");
});
