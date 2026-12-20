/** @jest-environment jsdom */

import "@testing-library/jest-dom";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { StrKey } from "@stellar/stellar-sdk";
import { RecipientLabels } from "@/components/wallet/RecipientLabels";
import { parseRecipientLabel, RECIPIENT_LABELS_KEY } from "@/lib/recipientLabels";
import { searchSettings } from "@/lib/settingsSearch";

const address = StrKey.encodeEd25519PublicKey(Buffer.alloc(32, 7));
const secret = StrKey.encodeEd25519SecretSeed(Buffer.alloc(32, 7));

const setItem = jest.fn();
const originalStorage = Object.getOwnPropertyDescriptor(window, "localStorage");
beforeEach(() => {
  const storage = new Map<string, string>();
  setItem.mockReset().mockImplementation((key: string, value: string) => storage.set(key, value));
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem,
    },
  });
});
afterEach(() => {
  cleanup();
  if (originalStorage) Object.defineProperty(window, "localStorage", originalStorage);
  else Reflect.deleteProperty(window, "localStorage");
});

function fill(recipient: string, label: string) {
  fireEvent.change(screen.getByLabelText("Public Stellar address"), { target: { value: recipient } });
  fireEvent.change(screen.getByLabelText("Label", { exact: true }), { target: { value: label } });
}

function add() {
  fireEvent.click(screen.getByRole("button", { name: "Add recipient label" }));
}

it("finds the recipient form through Preferences search", () => {
  expect(searchSettings("address book")[0]?.id).toBe("setting-recipient-labels");
});

it("adds, reloads, edits and removes a label while keeping its full address visible", () => {
  const { unmount } = render(<RecipientLabels />);
  fill(` ${address} `, "Sam");
  add();
  expect(screen.getByText(address)).toBeInTheDocument();
  expect(screen.getByText("Recipient label saved.")).toHaveAttribute("role", "status");
  unmount();

  render(<RecipientLabels />);
  expect(screen.getByText("Sam")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  const addressInput = screen.getByLabelText("Public Stellar address");
  expect(addressInput).toHaveValue(address);
  expect(addressInput).toHaveAttribute("readonly");
  fireEvent.change(screen.getByLabelText("Label", { exact: true }), { target: { value: "Sam’s savings" } });
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(screen.getByText("Sam’s savings")).toBeInTheDocument();
  expect(screen.getByText(address)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  expect(screen.queryByText(address)).not.toBeInTheDocument();
  expect(window.localStorage.getItem(RECIPIENT_LABELS_KEY)).toBe("[]");
});

it("rejects a bad checksum, a secret seed, blank labels, and duplicate addresses", () => {
  render(<RecipientLabels />);
  const badChecksum = address.slice(0, -1) + (address.endsWith("A") ? "B" : "A");
  for (const invalid of [badChecksum, secret]) {
    fill(invalid, "Recipient");
    add();
    expect(screen.getByRole("alert")).toHaveTextContent("valid public Stellar account address");
    expect(window.localStorage.getItem(RECIPIENT_LABELS_KEY)).toBeNull();
  }
  fill(address, "   ");
  add();
  expect(screen.getByRole("alert")).toHaveTextContent("Enter a label");

  fill(address, "Sam");
  add();
  fill(address, "Duplicate");
  add();
  expect(screen.getByRole("alert")).toHaveTextContent("already has a label");
  expect(screen.getByText("Sam")).toBeInTheDocument();
});

it("accepts a checksummed muxed account and preserves its complete identifier", () => {
  const muxed = StrKey.encodeMed25519PublicKey(Buffer.alloc(40, 8));
  expect(parseRecipientLabel(muxed, "Payroll")).toEqual({ entry: { address: muxed, label: "Payroll" } });
});

it("keeps the draft and reports storage failures without claiming it was saved", () => {
  render(<RecipientLabels />);
  fill(address, "Sam");
  setItem.mockImplementationOnce(() => {
    throw new Error("Storage unavailable");
  });
  add();
  expect(screen.getByRole("alert")).toHaveTextContent("could not be saved");
  expect(screen.getByLabelText("Label", { exact: true })).toHaveValue("Sam");
  expect(screen.queryByText("Recipient label saved.")).not.toBeInTheDocument();
});
