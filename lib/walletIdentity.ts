import { StrKey } from "@stellar/stellar-sdk";
import type { StellarNetwork } from "@/lib/stellarAddress";

export function isWalletIdentity(address: string, network: StellarNetwork) {
  return network !== "Unknown" && StrKey.isValidEd25519PublicKey(address);
}

/** Render the exact downloadable card. The QR payload is the public address. */
export async function renderWalletIdentityCard(address: string, network: StellarNetwork) {
  if (!isWalletIdentity(address, network)) throw new Error("Invalid wallet identity");

  const qrCode = await import("qrcode");
  const qr = document.createElement("canvas");
  await qrCode.toCanvas(qr, address, { width: 240, margin: 4, errorCorrectionLevel: "M" });

  const card = document.createElement("canvas");
  card.width = 480;
  card.height = 420;
  const context = card.getContext("2d");
  if (!context) throw new Error("Card rendering unavailable");

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, card.width, card.height);
  context.fillStyle = "#122034";
  context.textAlign = "center";
  context.font = "bold 24px sans-serif";
  context.fillText("Stellar public address", 240, 42);
  context.font = "16px sans-serif";
  context.fillText(network, 240, 70);
  context.drawImage(qr, 120, 82);
  context.font = "18px monospace";
  context.fillText(address.slice(0, 28), 240, 350);
  context.fillText(address.slice(28), 240, 375);

  return card.toDataURL("image/png");
}
