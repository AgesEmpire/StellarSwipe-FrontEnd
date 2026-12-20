import { Memo } from "@stellar/stellar-sdk";

export const MEMO_TYPES = ["none", "text", "id", "hash", "return"] as const;

export interface MemoDraft {
  type: (typeof MEMO_TYPES)[number];
  value: string;
}

export const EMPTY_MEMO_DRAFT: MemoDraft = { type: "none", value: "" };
const MAX_UINT64 = BigInt("18446744073709551615");

export function validateTransactionMemo(draft: MemoDraft):
  { memo: Memo; display: string } | { error: string } {
  const { type, value } = draft;
  switch (type) {
    case "none":
      return { memo: Memo.none(), display: "No memo" };
    case "text": {
      const bytes = new TextEncoder().encode(value).byteLength;
      if (bytes < 1 || bytes > 28 || Array.from(value).some((character) => /^[\uD800-\uDFFF]$/.test(character))) {
        return { error: "Enter valid text between 1 and 28 UTF-8 bytes." };
      }
      return { memo: Memo.text(value), display: JSON.stringify(value) };
    }
    case "id": {
      if (!/^\d{1,20}$/.test(value) || value.trim() !== value || BigInt(value) > MAX_UINT64) {
        return { error: "Enter an unsigned whole number from 0 to 18446744073709551615." };
      }
      const display = BigInt(value).toString();
      return { memo: Memo.id(display), display };
    }
    case "hash":
    case "return": {
      if (value.length !== 64 || !/^[0-9a-f]+$/i.test(value)) {
        return { error: "Enter exactly 64 hexadecimal characters." };
      }
      const display = value.toLowerCase();
      return { memo: type === "hash" ? Memo.hash(display) : Memo.return(display), display };
    }
  }
}
