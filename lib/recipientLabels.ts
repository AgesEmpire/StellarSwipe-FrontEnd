import { StrKey } from "@stellar/stellar-sdk";

export const RECIPIENT_LABELS_KEY = "stellarswipe.recipient-labels";
export const RECIPIENT_LABEL_MAX_LENGTH = 64;

export interface RecipientLabel {
  address: string;
  label: string;
}

export function parseRecipientLabel(
  rawAddress: string,
  rawLabel: string,
): { entry: RecipientLabel } | { error: string } {
  const address = rawAddress.trim();
  const validAccount =
    (address.length === 56 && StrKey.isValidEd25519PublicKey(address)) ||
    (address.length === 69 && StrKey.isValidMed25519PublicKey(address));
  if (!validAccount) return { error: "Enter a valid public Stellar account address." };

  const label = rawLabel.trim();
  if (!label || label.length > RECIPIENT_LABEL_MAX_LENGTH) {
    return { error: `Enter a label between 1 and ${RECIPIENT_LABEL_MAX_LENGTH} characters.` };
  }

  return { entry: { address, label } };
}

export function readRecipientLabels(storage: Pick<Storage, "getItem">): RecipientLabel[] {
  const value: unknown = JSON.parse(storage.getItem(RECIPIENT_LABELS_KEY) ?? "[]");
  if (!Array.isArray(value)) return [];

  const entries = new Map<string, RecipientLabel>();
  for (const item of value) {
    if (typeof item?.address !== "string" || typeof item?.label !== "string") continue;
    const result = parseRecipientLabel(item.address, item.label);
    if ("entry" in result) entries.set(result.entry.address, result.entry);
  }
  return [...entries.values()];
}
