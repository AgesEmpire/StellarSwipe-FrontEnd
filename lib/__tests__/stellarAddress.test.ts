import {
  isValidStellarAddress,
  networkLabel,
  explorerBaseUrl,
} from "../stellarAddress";

describe("isValidStellarAddress", () => {
  const VALID = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

  it("accepts a well-formed 56-char G key", () => {
    expect(isValidStellarAddress(VALID)).toBe(true);
  });

  it("rejects an address that doesn't start with G", () => {
    expect(isValidStellarAddress("SBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5")).toBe(false);
  });

  it("rejects an address that is too short", () => {
    expect(isValidStellarAddress("GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFL")).toBe(false);
  });

  it("rejects an address that is too long", () => {
    expect(isValidStellarAddress(VALID + "A")).toBe(false);
  });

  it("rejects an empty string", () => {
    expect(isValidStellarAddress("")).toBe(false);
  });

  it("rejects an address containing lowercase letters", () => {
    expect(isValidStellarAddress("gbbd47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5")).toBe(false);
  });

  it("rejects an address containing invalid characters (0, 1, 8, 9)", () => {
    // Replace a valid char with '0' — not in base32 alphabet
    const bad = "G" + "0".repeat(55);
    expect(isValidStellarAddress(bad)).toBe(false);
  });
});

describe("networkLabel", () => {
  it('maps "PUBLIC" to "Mainnet"', () => {
    expect(networkLabel("PUBLIC")).toBe("Mainnet");
  });

  it('maps "MAINNET" to "Mainnet"', () => {
    expect(networkLabel("MAINNET")).toBe("Mainnet");
  });

  it("is case-insensitive", () => {
    expect(networkLabel("public")).toBe("Mainnet");
    expect(networkLabel("Testnet")).toBe("Testnet");
    expect(networkLabel("FUTURENET")).toBe("Futurenet");
  });

  it('maps "TESTNET" to "Testnet"', () => {
    expect(networkLabel("TESTNET")).toBe("Testnet");
  });

  it('maps "FUTURENET" to "Futurenet"', () => {
    expect(networkLabel("FUTURENET")).toBe("Futurenet");
  });

  it("maps null to Unknown", () => {
    expect(networkLabel(null)).toBe("Unknown");
  });

  it("maps undefined to Unknown", () => {
    expect(networkLabel(undefined)).toBe("Unknown");
  });

  it("maps an empty string to Unknown", () => {
    expect(networkLabel("")).toBe("Unknown");
  });

  it("maps an unrecognised string to Unknown", () => {
    expect(networkLabel("SANDBOX")).toBe("Unknown");
  });
});

describe("explorerBaseUrl", () => {
  it("returns the public explorer URL for Mainnet", () => {
    expect(explorerBaseUrl("Mainnet")).toBe(
      "https://stellar.expert/explorer/public"
    );
  });

  it("returns the testnet explorer URL for Testnet", () => {
    expect(explorerBaseUrl("Testnet")).toBe(
      "https://stellar.expert/explorer/testnet"
    );
  });

  it("returns the futurenet explorer URL for Futurenet", () => {
    expect(explorerBaseUrl("Futurenet")).toBe(
      "https://stellar.expert/explorer/futurenet"
    );
  });

  it("falls back to the public explorer URL for Unknown", () => {
    expect(explorerBaseUrl("Unknown")).toBe(
      "https://stellar.expert/explorer/public"
    );
  });
});
