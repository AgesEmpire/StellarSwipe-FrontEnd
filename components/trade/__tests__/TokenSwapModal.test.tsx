/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { TokenSwapModal } from "@/components/trade/TokenSwapModal";

describe("TokenSwapModal XLM reserve warning", () => {
  it("warns and disables swapping when the projected XLM balance is below reserve", () => {
    render(<TokenSwapModal open onOpenChange={jest.fn()} />);

    fireEvent.change(screen.getByLabelText("Amount of XLM to swap"), {
      target: { value: "1233.56" },
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "This swap would leave 0.99999 XLM, below the 1.00 XLM minimum reserve.",
    );
    expect(
      screen.getByRole("button", { name: "Insufficient XLM for reserve" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", {
        name: "Learn about Stellar's base reserve",
      }),
    ).toBeInTheDocument();
  });

  it("allows swaps that leave at least the minimum reserve", () => {
    render(<TokenSwapModal open onOpenChange={jest.fn()} />);

    fireEvent.change(screen.getByLabelText("Amount of XLM to swap"), {
      target: { value: "100" },
    });

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Swap XLM → USDC" }),
    ).toBeEnabled();
  });
});
