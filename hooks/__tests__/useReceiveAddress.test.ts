/**
 * @jest-environment jsdom
 */
import { renderHook, act } from "@testing-library/react";
import { useReceiveAddress } from "../useReceiveAddress";

// ── Mock useWallet ────────────────────────────────────────────────────────────

const mockWalletState = {
  connected: false,
  publicKey: null as string | null,
  walletType: null as "freighter" | "albedo" | null,
  connecting: false,
  error: null as string | null,
  truncatedPublicKey: null as string | null,
  connect: jest.fn(),
  disconnect: jest.fn(),
  clearError: jest.fn(),
};

jest.mock("@/hooks/useWallet", () => ({
  useWallet: () => mockWalletState,
}));

// ── Mock @stellar/freighter-api ───────────────────────────────────────────────

const mockGetNetworkDetails = jest.fn();
jest.mock("@stellar/freighter-api", () => ({
  getNetworkDetails: () => mockGetNetworkDetails(),
}));

const VALID_KEY = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

afterEach(() => {
  jest.clearAllMocks();
  // Reset wallet state to disconnected between tests
  mockWalletState.connected = false;
  mockWalletState.publicKey = null;
  mockWalletState.walletType = null;
  mockWalletState.connecting = false;
});

describe("useReceiveAddress", () => {
  describe("when no wallet is connected", () => {
    it("returns address: null", () => {
      const { result } = renderHook(() => useReceiveAddress());
      expect(result.current.address).toBeNull();
    });

    it("returns network: Unknown", () => {
      const { result } = renderHook(() => useReceiveAddress());
      expect(result.current.network).toBe("Unknown");
    });

    it("returns loading: false when not connecting", () => {
      const { result } = renderHook(() => useReceiveAddress());
      expect(result.current.loading).toBe(false);
    });

    it("returns loading: true while connecting", () => {
      mockWalletState.connecting = true;
      const { result } = renderHook(() => useReceiveAddress());
      expect(result.current.loading).toBe(true);
    });
  });

  describe("when a Freighter wallet is connected", () => {
    beforeEach(() => {
      mockWalletState.connected = true;
      mockWalletState.publicKey = VALID_KEY;
      mockWalletState.walletType = "freighter";
    });

    it("returns the wallet's public key as address", () => {
      mockGetNetworkDetails.mockResolvedValue({ network: "PUBLIC" });
      const { result } = renderHook(() => useReceiveAddress());
      expect(result.current.address).toBe(VALID_KEY);
    });

    it("resolves Mainnet from PUBLIC", async () => {
      mockGetNetworkDetails.mockResolvedValue({ network: "PUBLIC" });
      const { result } = renderHook(() => useReceiveAddress());
      await act(async () => {
        // flush the dynamic import + state update
        await new Promise((r) => setTimeout(r, 0));
      });
      expect(result.current.network).toBe("Mainnet");
    });

    it("resolves Testnet from TESTNET", async () => {
      mockGetNetworkDetails.mockResolvedValue({ network: "TESTNET" });
      const { result } = renderHook(() => useReceiveAddress());
      await act(async () => {
        await new Promise((r) => setTimeout(r, 0));
      });
      expect(result.current.network).toBe("Testnet");
    });

    it("resolves Futurenet from FUTURENET", async () => {
      mockGetNetworkDetails.mockResolvedValue({ network: "FUTURENET" });
      const { result } = renderHook(() => useReceiveAddress());
      await act(async () => {
        await new Promise((r) => setTimeout(r, 0));
      });
      expect(result.current.network).toBe("Futurenet");
    });

    it("falls back to Unknown when getNetworkDetails throws", async () => {
      mockGetNetworkDetails.mockRejectedValue(new Error("Extension busy"));
      const { result } = renderHook(() => useReceiveAddress());
      await act(async () => {
        await new Promise((r) => setTimeout(r, 0));
      });
      expect(result.current.network).toBe("Unknown");
    });

    it("falls back to Unknown when getNetworkDetails returns null", async () => {
      mockGetNetworkDetails.mockResolvedValue(null);
      const { result } = renderHook(() => useReceiveAddress());
      await act(async () => {
        await new Promise((r) => setTimeout(r, 0));
      });
      expect(result.current.network).toBe("Unknown");
    });
  });

  describe("when an Albedo wallet is connected", () => {
    beforeEach(() => {
      mockWalletState.connected = true;
      mockWalletState.publicKey = VALID_KEY;
      mockWalletState.walletType = "albedo";
    });

    it("returns the wallet's public key as address", () => {
      const { result } = renderHook(() => useReceiveAddress());
      expect(result.current.address).toBe(VALID_KEY);
    });

    it("returns Unknown network (Albedo does not expose a network)", () => {
      const { result } = renderHook(() => useReceiveAddress());
      expect(result.current.network).toBe("Unknown");
    });

    it("does not call getNetworkDetails for Albedo", async () => {
      const { result } = renderHook(() => useReceiveAddress());
      await act(async () => {
        await new Promise((r) => setTimeout(r, 0));
      });
      expect(mockGetNetworkDetails).not.toHaveBeenCalled();
      expect(result.current.network).toBe("Unknown");
    });
  });
});
