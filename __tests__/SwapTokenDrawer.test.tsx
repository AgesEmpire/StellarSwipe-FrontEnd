import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SwapCard } from "@/components/SwapCard";
import { TokenSearchModal, filterTokens, type Token } from "@/components/TokenSearchModal";
import { MobileDrawer } from "@/components/MobileDrawer";

vi.mock("next/navigation", () => ({ usePathname: () => "/journal" }));

const disconnect = vi.fn();
vi.mock("@/hooks/useWallet", () => ({
  useWallet: () => ({ connected: true, publicKey: "GABCDEFGHIJKLMNOPQRSTUVWXYZ234567", disconnect }),
}));
vi.mock("@/components/ThemeToggle", () => ({
  ThemeToggle: () => <button type="button">Toggle theme</button>,
}));

const TOKENS: Token[] = [
  { symbol: "XLM", name: "Stellar Lumens", address: "native", balance: 100 },
  { symbol: "USDC", name: "USD Coin", address: "GUSDCADDRESS", balance: 50 },
  { symbol: "AQUA", name: "Aquarius", address: "GAQUAADDRESS", balance: 0 },
];

function mockReducedMotion(reduce: boolean) {
  window.matchMedia = vi.fn().mockReturnValue({ matches: reduce }) as never;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("TokenSearchModal (#1188)", () => {
  it("fuzzy filters by symbol, name or address", () => {
    expect(filterTokens(TOKENS, "usd").map((t) => t.symbol)).toEqual(["USDC"]);
    expect(filterTokens(TOKENS, "aqrs").map((t) => t.symbol)).toEqual(["AQUA"]);
    expect(filterTokens(TOKENS, "gusdc").map((t) => t.symbol)).toEqual(["USDC"]);
  });

  it("autofocuses search, supports keyboard selection and shows empty state", () => {
    const onSelect = vi.fn();
    render(<TokenSearchModal open tokens={TOKENS} onSelect={onSelect} onClose={() => {}} />);
    const input = screen.getByRole("combobox", { name: /search tokens/i });
    expect(input).toHaveFocus();
    expect(screen.getAllByRole("option")).toHaveLength(3);
    expect(screen.getByText("Stellar Lumens")).toBeInTheDocument();

    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledWith(TOKENS[1]);

    fireEvent.change(input, { target: { value: "zzzz" } });
    expect(screen.getByRole("status")).toHaveTextContent(/no tokens match/i);
  });
});

describe("SwapCard (#1186)", () => {
  it("swaps instantly when reduced motion is preferred", () => {
    mockReducedMotion(true);
    render(<SwapCard tokens={TOKENS} />);
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: /reverse swap direction/i }));
    expect(screen.getByRole("button", { name: /select from token, current USDC/i })).toBeInTheDocument();
    expect(screen.getByLabelText("To")).toHaveValue("5");
  });

  it("flips then swaps the token pair when motion is allowed", () => {
    vi.useFakeTimers();
    mockReducedMotion(false);
    render(<SwapCard tokens={TOKENS} />);
    fireEvent.click(screen.getByRole("button", { name: /reverse swap direction/i }));
    expect(screen.getByTestId("swap-card").className).toContain("rotateX(90deg)");
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(screen.getByTestId("swap-card").className).not.toContain("rotateX(90deg)");
    expect(screen.getByRole("button", { name: /select from token, current USDC/i })).toBeInTheDocument();
  });
});

describe("MobileDrawer (#1189)", () => {
  const links = [
    { href: "/", label: "Home" },
    { href: "/journal", label: "Journal" },
  ];

  it("opens with links, theme toggle and wallet, and closes on Escape and link click", () => {
    render(<MobileDrawer links={links} />);
    const trigger = screen.getByRole("button", { name: /open navigation menu/i });
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const dialog = screen.getByRole("dialog", { name: /navigation menu/i });
    expect(dialog).toContainElement(screen.getByRole("link", { name: "Journal" }));
    expect(screen.getByRole("link", { name: "Journal" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: /toggle theme/i })).toBeInTheDocument();
    expect(screen.getByText(/GABCDE…234567/)).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("link", { name: "Home" }));
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("closes on backdrop click, traps focus, and disconnects", () => {
    render(<MobileDrawer links={links} />);
    const trigger = screen.getByRole("button", { name: /open navigation menu/i });
    fireEvent.click(trigger);
    fireEvent.click(screen.getByTestId("mobile-drawer-backdrop"));
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(trigger);
    const close = screen.getByRole("button", { name: /close navigation menu/i });
    expect(close).toHaveFocus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(screen.getByRole("button", { name: /disconnect/i })).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: /disconnect/i }));
    expect(disconnect).toHaveBeenCalled();
  });
});
