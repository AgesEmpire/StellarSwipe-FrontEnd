"use client";

import { useId } from "react";
import { Button } from "@/components/ui/button";
import { MEMO_TYPES, type MemoDraft } from "@/lib/trade/transactionMemo";

const labels: Record<MemoDraft["type"], string> = {
  none: "No memo",
  text: "Text",
  id: "Numeric ID",
  hash: "Hash",
  return: "Return hash",
};

export function TransactionMemoEditor({
  draft, onChange, review, onEdit, error, busy,
}: {
  draft: MemoDraft;
  onChange: (draft: MemoDraft) => void;
  review?: string;
  onEdit: () => void;
  error?: string;
  busy: boolean;
}) {
  const typeId = useId();
  const valueId = useId();
  const errorId = useId();
  const fieldClass = "w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm";

  return (
    <fieldset disabled={busy} className="mt-4 grid gap-2 rounded-lg border border-border p-3">
      <legend className="px-1 text-sm font-medium">Transaction memo</legend>
      {review !== undefined ? (
        <div className="grid gap-2">
          <p className="text-xs font-medium">Memo to sign · {labels[draft.type]}</p>
          <code dir="ltr" className="break-all whitespace-pre-wrap text-sm">{review}</code>
          <Button type="button" size="sm" variant="outline" className="justify-self-start" onClick={onEdit}>
            Edit memo
          </Button>
        </div>
      ) : (
        <>
          <label htmlFor={typeId} className="text-xs">Memo type</label>
          <select id={typeId} value={draft.type} className={fieldClass} onChange={(event) => {
            onChange({ type: event.target.value as MemoDraft["type"], value: "" });
          }}>
            {MEMO_TYPES.map((type) => <option key={type} value={type}>{labels[type]}</option>)}
          </select>
          {draft.type !== "none" && (
            <>
              <label htmlFor={valueId} className="text-xs">Memo value</label>
              <input
                id={valueId}
                value={draft.value}
                className={fieldClass}
                inputMode={draft.type === "id" ? "numeric" : "text"}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? errorId : undefined}
                onChange={(event) => onChange({ ...draft, value: event.target.value })}
              />
            </>
          )}
        </>
      )}
      {error && <p id={errorId} role="alert" className="text-xs text-destructive">{error}</p>}
    </fieldset>
  );
}
