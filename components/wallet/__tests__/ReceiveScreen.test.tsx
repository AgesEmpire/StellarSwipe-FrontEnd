/**
 * @jest-environment jsdom
 */
jest.mock("@sentry/nextjs", () => ({ captureException: jest.fn() }), { virtual: true });

import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { ReceiveScreen } from "../ReceiveScreen";

// ── Mock useReceiveAddress ────────────────────────────────────────────────────

type ReceiveAddressState = {
  address: string | null;
  network: "Mainnet" | "Testnet" | "Futurenet" | "Unknown";
  loading: boolean;
};

const mockState: ReceiveAddressState = {
  address: null,
  network: "Unknown",
  loading: false,
};

jest.mock("@/hooks/useReceiveAddress", () => ({
  useReceiveAddress: () => mockState,
}));

// ── Mock generateQRCodeSVG ────────────────────────────────────────────────────

jest.mock("@/lib/qrCode", () => ({
  generateQRCodeSVG: (address: string) =>
    `<svg role="img" aria-hidden="true"><title>${address}</title></svg>`,
}));

const VALID_ADDRESS = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

afterEach(() => {
  mockState.address = null;
  mockState.network = "Unknown";
  mockState.loading = false;
});

describe("ReceiveScreen", () => {
  describe("loading state", () => {
    it("renders a loading skeleton when loading is true", () => {
      mockState.loading = true;
      const { container } = render(<ReceiveScreen />);
      // Skeleton has animate-pulse class
      expect(container.querySelector(".animate-pulse")).toBeInTheDocument();
    });

    it("does not render the heading while loading", () => {
      mockState.loading = true;
      render(<ReceiveScreen />);
      expect(screen.queryByRole("heading", { name: /receive/i })).toBeNull();
    });
  });

  describe("no wallet connected", () => {
    it("renders a message when no wallet is connected", () => {
      render(<ReceiveScreen />);
      expect(screen.getByText(/no wallet connected/i)).toBeInTheDocument();
    });

    it("does not render the heading when no wallet is connected", () => {
      render(<ReceiveScreen />);
      expect(screen.queryByRole("heading", { name: /receive/i })).toBeNull();
    });
  });

  describe("wallet connected", () => {
    beforeEach(() => {
      mockState.address = VALID_ADDRESS;
      mockState.network = "Mainnet";
    });

    it("renders the Receive heading", () => {
      render(<ReceiveScreen />);
      expect(
        screen.getByRole("heading", { name: /receive/i })
      ).toBeInTheDocument();
    });

    it("renders the QR code region with the address in its accessible label", () => {
      render(<ReceiveScreen />);
      expect(
        screen.getByRole("img", {
          name: new RegExp(VALID_ADDRESS),
        })
      ).toBeInTheDocument();
    });

    it("renders the full address in a copy field", () => {
      render(<ReceiveScreen />);
      // The CopyField renders the full value in a title attribute on its span.
      // getAllByTitle because the mocked SVG also injects a <title> with the same text.
      const matches = screen.getAllByTitle(VALID_ADDRESS);
      expect(matches.length).toBeGreaterThanOrEqual(1);
    });

    it("shows the network badge", () => {
      render(<ReceiveScreen />);
      expect(screen.getByText("Mainnet")).toBeInTheDocument();
    });

    it("renders an explorer link pointing to the correct address", () => {
      render(<ReceiveScreen />);
      const link = screen.getByRole("link", { name: /stellar expert/i });
      expect(link).toHaveAttribute(
        "href",
        expect.stringContaining(VALID_ADDRESS)
      );
    });

    it("opens the explorer link in a new tab", () => {
      render(<ReceiveScreen />);
      const link = screen.getByRole("link", { name: /stellar expert/i });
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    });

    it("shows a Testnet badge for Testnet", () => {
      mockState.network = "Testnet";
      render(<ReceiveScreen />);
      expect(screen.getByText("Testnet")).toBeInTheDocument();
    });

    it("shows an Unknown badge when the network cannot be determined", () => {
      mockState.network = "Unknown";
      render(<ReceiveScreen />);
      expect(screen.getByText("Unknown")).toBeInTheDocument();
    });
  });

  describe("invalid address", () => {
    it("renders an alert instead of the QR code for a non-Stellar address", () => {
      mockState.address = "not-a-stellar-key";
      render(<ReceiveScreen />);
      expect(screen.getByRole("alert")).toBeInTheDocument();
      expect(screen.queryByRole("img", { name: /qr code/i })).toBeNull();
    });
  });
});
