"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import {
  parseRecipientLabel,
  readRecipientLabels,
  RECIPIENT_LABEL_MAX_LENGTH,
  RECIPIENT_LABELS_KEY,
  type RecipientLabel,
} from "@/lib/recipientLabels";

const inputClass =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring";

export function RecipientLabels() {
  const addressId = useId();
  const labelId = useId();
  const formErrorId = useId();
  const labelInput = useRef<HTMLInputElement>(null);
  const [entries, setEntries] = useState<RecipientLabel[]>([]);
  const [ready, setReady] = useState(false);
  const [address, setAddress] = useState("");
  const [label, setLabel] = useState("");
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    function refresh() {
      try {
        setEntries(readRecipientLabels(window.localStorage));
        setReady(true);
      } catch {
        setReady(false);
        setError("Saved recipient labels could not be read from this browser.");
      }
    }
    refresh();
    function sync(event: StorageEvent) {
      if (event.key === RECIPIENT_LABELS_KEY || event.key === null) refresh();
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function clearDraft() {
    setAddress("");
    setLabel("");
    setEditing(false);
  }

  function updateEntries(
    change: (current: RecipientLabel[]) => RecipientLabel[] | string,
    success: string,
  ) {
    setError("");
    setStatus("");
    try {
      const storage = window.localStorage;
      const current = readRecipientLabels(storage);
      const updated = change(current);
      if (typeof updated === "string") {
        setEntries(current);
        setError(updated);
        return false;
      }
      storage.setItem(RECIPIENT_LABELS_KEY, JSON.stringify(updated));
      setEntries(updated);
      setStatus(success);
      return true;
    } catch {
      setError("Recipient labels could not be saved in this browser.");
      return false;
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("");
    const result = parseRecipientLabel(address, label);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    const { entry } = result;
    const saved = updateEntries((current) => {
      const exists = current.some((item) => item.address === entry.address);
      if (editing) {
        if (!exists) return "This label was removed. Cancel editing to add it again.";
        return current.map((item) => item.address === entry.address ? entry : item);
      }
      if (exists) return "This address already has a label. Edit its existing entry.";
      return [...current, entry];
    }, editing ? "Recipient label updated." : "Recipient label saved.");
    if (saved) clearDraft();
  }

  return (
    <div className="space-y-4">
      <form onSubmit={save} className="grid gap-3" aria-describedby={error ? formErrorId : undefined}>
        <div className="grid gap-1">
          <label htmlFor={addressId} className="text-xs font-medium">Public Stellar address</label>
          <input
            id={addressId}
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            readOnly={editing}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            dir="ltr"
            className={`${inputClass} font-mono`}
          />
        </div>
        <div className="grid gap-1">
          <label htmlFor={labelId} className="text-xs font-medium">Label</label>
          <input
            ref={labelInput}
            id={labelId}
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            maxLength={RECIPIENT_LABEL_MAX_LENGTH}
            autoComplete="off"
            className={inputClass}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" disabled={!ready}>
            {editing ? "Save changes" : "Add recipient label"}
          </Button>
          {editing && (
            <Button type="button" variant="outline" size="sm" onClick={() => {
              clearDraft();
              setError("");
            }}>Cancel</Button>
          )}
        </div>
        {error && <p id={formErrorId} role="alert" className="text-sm text-red-500">{error}</p>}
        <p role="status" className="text-xs text-foreground-muted">{status}</p>
      </form>
      {entries.length > 0 && (
        <ul className="divide-y divide-border">
          {entries.map((entry) => (
            <li key={entry.address} className="space-y-2 py-3">
              <p className="break-words text-sm font-medium"><bdi>{entry.label}</bdi></p>
              <code className="block break-all text-xs text-foreground-muted" dir="ltr">{entry.address}</code>
              <div className="flex flex-wrap items-start gap-2">
                <CopyButton value={entry.address} label="Copy recipient address" />
                <Button type="button" variant="outline" size="sm" onClick={() => {
                  setAddress(entry.address);
                  setLabel(entry.label);
                  setEditing(true);
                  setError("");
                  setStatus("");
                  labelInput.current?.focus();
                }}>Edit</Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => {
                  const removed = updateEntries(
                    (current) => current.filter((item) => item.address !== entry.address),
                    "Recipient label removed.",
                  );
                  if (removed && editing && address === entry.address) clearDraft();
                }}>Remove</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
