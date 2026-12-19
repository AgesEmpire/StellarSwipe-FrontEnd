/**
 * @jest-environment jsdom
 */

import { createElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TradeModal } from "@/components/TradeModal";
import { TradeDraftRecoveryPrompt } from "@/components/TradeDraftRecoveryPrompt";
import { TRADE_DRAFT_STORAGE_KEY, type TradeDraft } from "@/lib/tradeDraft";

const now = Date.now();

function makeDraft(overrides: Partial<TradeDraft> = {}): TradeDraft {
  return {
    version: 1,
    orderType: "MARKET",
    amount: "100",
    limitPrice: "",
    stopLoss: 10,
    positionLimit: false,
    marketPrice: 0.5,
    quoteUpdatedAt: now,
    savedAt: now,
    ...overrides,
  };
}

describe("TradeDraftRecoveryPrompt", () => {
  it("identifies the draft and exposes accessible restore/discard actions", () => {
    const onRestore = jest.fn();
    const onDiscard = jest.fn();
    render(
      createElement(TradeDraftRecoveryPrompt, {
        draft: makeDraft(),
        onRestore,
        onDiscard,
      })
    );

    const dialog = screen.getByRole("alertdialog", {
      name: /unfinished trade found/i,
    });
    expect(dialog.textContent).toContain("Market order for 100 XLM");
    expect(dialog.textContent).not.toContain("wallet");

    fireEvent.click(screen.getByRole("button", { name: /restore draft/i }));
    expect(onRestore).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /discard draft/i }));
    expect(onDiscard).toHaveBeenCalledTimes(1);
  });

  it("notes that an expired quote will refresh before submit", () => {
    render(
      createElement(TradeDraftRecoveryPrompt, {
        draft: makeDraft({ quoteUpdatedAt: now - 60_000 }),
        onRestore: jest.fn(),
        onDiscard: jest.fn(),
      })
    );

    expect(screen.getByRole("status").textContent).toMatch(/expired/i);
  });
});

describe("TradeModal – draft recovery quote refresh", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("refreshes an expired quote before submit and clears the draft", async () => {
    const onConfirm = jest.fn();
    const onQuoteRefresh = jest.fn().mockResolvedValue(0.6);

    render(
      createElement(TradeModal, {
        open: true,
        onClose: jest.fn(),
        onConfirm,
        onQuoteRefresh,
        marketPrice: 0.5,
        initialDraft: makeDraft({ quoteUpdatedAt: now - 60_000 }),
      })
    );

    fireEvent.click(
      screen.getByRole("button", { name: /confirm market order/i })
    );

    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1), {
      timeout: 3000,
    });
    expect(onQuoteRefresh).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith({
      amount: "100",
      price: 0.6,
      orderType: "MARKET",
    });
    expect(localStorage.getItem(TRADE_DRAFT_STORAGE_KEY)).toBeNull();
  });

  it("does not refresh a fresh quote before submit", async () => {
    const onConfirm = jest.fn();
    const onQuoteRefresh = jest.fn().mockResolvedValue(0.6);

    render(
      createElement(TradeModal, {
        open: true,
        onClose: jest.fn(),
        onConfirm,
        onQuoteRefresh,
        marketPrice: 0.5,
        initialDraft: makeDraft(),
      })
    );

    fireEvent.click(
      screen.getByRole("button", { name: /confirm market order/i })
    );

    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1), {
      timeout: 3000,
    });
    expect(onQuoteRefresh).not.toHaveBeenCalled();
    expect(onConfirm).toHaveBeenCalledWith({
      amount: "100",
      price: 0.5,
      orderType: "MARKET",
    });
  });

  it("persists unfinished input when the modal closes", () => {
    render(createElement(TradeModal, { open: true, onClose: jest.fn(), marketPrice: 0.5 }));

    fireEvent.change(screen.getByLabelText(/limit price/i), {
      target: { value: "0.4821" },
    });
    fireEvent.change(screen.getByLabelText(/amount/i), {
      target: { value: "50" },
    });

    const stored = localStorage.getItem(TRADE_DRAFT_STORAGE_KEY);
    expect(stored).not.toBeNull();
    expect(stored).toContain('"amount":"50"');
  });
});
