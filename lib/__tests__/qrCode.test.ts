import { generateQRCodeSVG } from "../qrCode";

const SHORT = "HELLO"; // 5 bytes, fits version 1
const STELLAR_ADDRESS = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"; // 56 bytes, fits version 3

describe("generateQRCodeSVG", () => {
  describe("return value structure", () => {
    it("returns a string", () => {
      expect(typeof generateQRCodeSVG(SHORT)).toBe("string");
    });

    it("returns a string starting with <svg", () => {
      expect(generateQRCodeSVG(SHORT)).toMatch(/^<svg /);
    });

    it("returns a string ending with </svg>", () => {
      expect(generateQRCodeSVG(SHORT)).toMatch(/<\/svg>$/);
    });

    it("includes a viewBox attribute", () => {
      expect(generateQRCodeSVG(SHORT)).toMatch(/viewBox="/);
    });

    it("includes role=img for accessibility", () => {
      expect(generateQRCodeSVG(SHORT)).toContain('role="img"');
    });

    it("includes aria-hidden on the SVG element", () => {
      expect(generateQRCodeSVG(SHORT)).toContain('aria-hidden="true"');
    });

    it("includes at least one <rect> element for dark modules", () => {
      expect(generateQRCodeSVG(SHORT)).toMatch(/<rect /);
    });
  });

  describe("Stellar address", () => {
    it("encodes a 56-char Stellar address without throwing", () => {
      expect(() => generateQRCodeSVG(STELLAR_ADDRESS)).not.toThrow();
    });

    it("produces a larger viewBox for a 56-char address than for a short string", () => {
      const shortSvg = generateQRCodeSVG(SHORT);
      const addressSvg = generateQRCodeSVG(STELLAR_ADDRESS);

      const shortMatch = shortSvg.match(/viewBox="0 0 (\d+) (\d+)"/);
      const addressMatch = addressSvg.match(/viewBox="0 0 (\d+) (\d+)"/);

      expect(shortMatch).not.toBeNull();
      expect(addressMatch).not.toBeNull();

      const shortSize = parseInt(shortMatch![1], 10);
      const addressSize = parseInt(addressMatch![1], 10);

      expect(addressSize).toBeGreaterThan(shortSize);
    });
  });

  describe("options", () => {
    it("uses currentColor as the default fill", () => {
      expect(generateQRCodeSVG(SHORT)).toContain('fill="currentColor"');
    });

    it("respects a custom darkColor", () => {
      const svg = generateQRCodeSVG(SHORT, { darkColor: "#000000" });
      expect(svg).toContain('fill="#000000"');
    });

    it("does not include a background rect when lightColor is transparent (default)", () => {
      const svg = generateQRCodeSVG(SHORT);
      // Count rect elements: all should be module rects, none a background fill
      const bgPattern = /fill="transparent"/;
      expect(svg).not.toMatch(bgPattern);
    });

    it("adds a background rect when lightColor is provided", () => {
      const svg = generateQRCodeSVG(SHORT, { lightColor: "#ffffff" });
      expect(svg).toContain('fill="#ffffff"');
    });

    it("respects a custom quietZone in the viewBox dimensions", () => {
      const svg0 = generateQRCodeSVG(SHORT, { quietZone: 0 });
      const svg8 = generateQRCodeSVG(SHORT, { quietZone: 8 });

      const match0 = svg0.match(/viewBox="0 0 (\d+)/);
      const match8 = svg8.match(/viewBox="0 0 (\d+)/);

      expect(match0).not.toBeNull();
      expect(match8).not.toBeNull();

      // quietZone 8 adds 2×(8-0)=16 more modules on each axis
      expect(parseInt(match8![1], 10) - parseInt(match0![1], 10)).toBe(16);
    });
  });

  describe("error handling", () => {
    it("throws when the input exceeds 84 bytes", () => {
      const tooLong = "A".repeat(85);
      expect(() => generateQRCodeSVG(tooLong)).toThrow();
    });

    it("does not throw at exactly 84 bytes", () => {
      const maxLen = "A".repeat(84);
      expect(() => generateQRCodeSVG(maxLen)).not.toThrow();
    });
  });
});
