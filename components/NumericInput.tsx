"use client";

import {
  ChangeEvent,
  FocusEvent,
  useCallback,
  useId,
  useRef,
} from "react";
import { CheckCircle2 } from "lucide-react";
import {
  validateNumeric,
  type NumericValidationOptions,
} from "@/hooks/useNumericValidation";
import { Input } from "@/components/Input";
import { cn } from "@/lib/utils";

export interface NumericInputProps extends NumericValidationOptions {
  /** Visible label for the field. */
  label: string;
  /** Input name attribute. */
  name: string;
  /** Controlled raw string value. */
  value: string;
  /** Called with the new raw string on every keystroke. */
  onChange: (value: string) => void;
  /** Called when the field loses focus. */
  onBlur?: () => void;
  /** Unit suffix shown inside the input (e.g. "%" or "XLM"). */
  unit?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  /** Extra Tailwind classes on the outer wrapper. */
  className?: string;
  /**
   * Whether the field has been touched (interacted with) — when true the
   * validation error becomes visible.  Pass the `touched` flag from
   * `useNumericValidation` to drive this automatically.
   */
  touched?: boolean;
  /** Override label for the helper hint shown when there is no error. */
  helperText?: string;
  /** Show a green success indicator when the value is valid. */
  showSuccess?: boolean;
}

/**
 * A controlled input specialised for numeric and percentage values.
 *
 * Features:
 * - Accepts both `.` and `,` as decimal separators (normalised on blur).
 * - Enforces min, max, and precision constraints from NumericValidationOptions.
 * - Displays inline validation rules and accessible error announcements.
 * - Strips pasted non-numeric noise.
 * - Works with `useNumericValidation` for full form-level control.
 */
export function NumericInput({
  label,
  name,
  value,
  onChange,
  onBlur,
  unit,
  placeholder,
  disabled = false,
  required = false,
  className,
  touched = false,
  helperText,
  showSuccess = true,
  // NumericValidationOptions forwarded to validateNumeric
  min,
  max,
  precision,
  isPercent,
  requiredMessage,
}: NumericInputProps) {
  const fieldId = useId();

  const inputRef = useRef<HTMLInputElement>(null);

  const validationResult = validateNumeric(value, {
    min,
    max,
    precision,
    required,
    isPercent,
    requiredMessage,
  });

  const error = touched ? validationResult.error : null;
  const isValid =
    showSuccess &&
    touched &&
    value !== "" &&
    validationResult.isValid;

  // Build a static hint string that describes the constraints.
  const constraintHint = buildConstraintHint({ min, max, precision, isPercent });

  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      // Strip characters that can never be part of a valid number except the
      // minus sign, digits, period, and comma (locale decimal separator).
      const sanitised = e.target.value.replace(/[^0-9.,-]/g, "");
      onChange(sanitised);
    },
    [onChange]
  );

  const handleBlur = useCallback(
    (_e: FocusEvent<HTMLInputElement>) => {
      // Normalise comma → period on blur so the stored value is canonical.
      if (value.includes(",")) {
        onChange(value.replace(",", "."));
      }
      onBlur?.();
    },
    [value, onChange, onBlur]
  );

  // The shared Input primitive owns the base styling, error/success borders,
  // disabled treatment, and aria-invalid wiring.  We only add the padding
  // needed to make room for the unit suffix / success tick.
  const inputClasses = cn(
    unit ? "pl-3 pr-10" : undefined,
    isValid && !unit && "pr-8"
  );

  // The shared Input primitive renders the error message (role="alert") and
  // helper text itself, wiring aria-describedby for us.  The constraint hint
  // is NumericInput-specific, so we surface it as the helper text when there
  // is no error and no explicit helperText was provided.
  const resolvedHelperText =
    helperText ?? (constraintHint || undefined);

  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={fieldId}
        className="block text-sm font-medium text-foreground"
      >
        {label}
        {required && (
          <span className="ml-0.5 text-destructive" aria-hidden="true">
            *
          </span>
        )}
      </label>

      <div className="relative">
        <Input
          ref={inputRef}
          id={fieldId}
          name={name}
          type="text"
          inputMode="decimal"
          value={value}
          onChange={handleChange}
          onBlur={handleBlur}
          disabled={disabled}
          required={required}
          placeholder={placeholder ?? (isPercent ? "0–100" : undefined)}
          error={error ?? undefined}
          helperText={resolvedHelperText}
          success={isValid}
          autoComplete="off"
          className={inputClasses}
        />

        {/* Unit suffix */}
        {unit && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-foreground-muted select-none"
          >
            {unit}
          </span>
        )}

        {/* Success tick — only when no unit suffix to avoid overlap */}
        {isValid && !unit && (
          <CheckCircle2
            size={14}
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-emerald-500"
          />
        )}
      </div>
    </div>
  );
}

// ─── helpers ─────────────────────────────────────────────────────────────────

function buildConstraintHint(opts: NumericValidationOptions): string {
  const parts: string[] = [];

  const effectiveMin = opts.min ?? (opts.isPercent ? 0 : undefined);
  const effectiveMax = opts.max ?? (opts.isPercent ? 100 : undefined);

  if (effectiveMin !== undefined && effectiveMax !== undefined) {
    parts.push(`Range: ${effectiveMin}–${effectiveMax}${opts.isPercent ? "%" : ""}`);
  } else if (effectiveMin !== undefined) {
    parts.push(`Min: ${effectiveMin}${opts.isPercent ? "%" : ""}`);
  } else if (effectiveMax !== undefined) {
    parts.push(`Max: ${effectiveMax}${opts.isPercent ? "%" : ""}`);
  }

  if (opts.precision !== undefined) {
    parts.push(
      opts.precision === 0
        ? "Whole numbers only"
        : `Up to ${opts.precision} decimal place${opts.precision !== 1 ? "s" : ""}`
    );
  }

  return parts.join(" · ");
}
