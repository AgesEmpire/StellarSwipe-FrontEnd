"use client";

import {
  ChangeEvent,
  FocusEvent,
  ReactNode,
  cloneElement,
  isValidElement,
  useCallback,
  useId,
  useMemo,
  useState,
} from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Input } from "./Input";
import { Textarea } from "./Textarea";

type ValidateFn = (value: string) => string | null;

interface UseFormValidationOptions {
  initialValues?: Record<string, string>;
  validate?: Record<string, ValidateFn>;
}

export function useFormValidation({
  initialValues = {},
  validate = {},
}: UseFormValidationOptions = {}) {
  const [values, setValues] = useState<Record<string, string>>(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const setValue = useCallback(
    (name: string, value: string) => {
      setValues((prev) => ({ ...prev, [name]: value }));
      if (touched[name] && validate[name]) {
        const error = validate[name](value);
        setErrors((prev) => ({ ...prev, [name]: error ?? "" }));
      }
    },
    [touched, validate]
  );

  const setFieldTouched = useCallback(
    (name: string) => {
      setTouched((prev) => ({ ...prev, [name]: true }));
      if (validate[name]) {
        const error = validate[name](values[name] ?? "");
        setErrors((prev) => ({ ...prev, [name]: error ?? "" }));
      }
    },
    [validate, values]
  );

  const validateAll = useCallback(() => {
    const nextErrors: Record<string, string> = {};
    let valid = true;
    for (const [name, fn] of Object.entries(validate)) {
      const error = fn(values[name] ?? "");
      if (error) {
        nextErrors[name] = error;
        valid = false;
      }
    }
    setErrors(nextErrors);
    setTouched(
      Object.keys(validate).reduce(
        (acc, k) => ({ ...acc, [k]: true }),
        {} as Record<string, boolean>
      )
    );
    return valid;
  }, [validate, values]);

  const isValid = useMemo(
    () => Object.values(errors).every((e) => !e),
    [errors]
  );

  return {
    values,
    errors,
    touched,
    setValue,
    setFieldTouched,
    validateAll,
    isValid,
  };
}

interface SelectOption {
  label: string;
  value: string;
}

type FieldType =
  | "text"
  | "email"
  | "password"
  | "number"
  | "select"
  | "date"
  | "textarea";

interface FormFieldProps {
  label: string;
  name: string;
  type?: FieldType;
  required?: boolean;
  validate?: ValidateFn;
  error?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  options?: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /** Guidance shown below the field when there is no error. */
  helperText?: string;
  /** Show a success indicator once the field is touched, has a value, and passes validation. */
  showSuccess?: boolean;
  /** Optional custom control. Receives the generated id and ARIA wiring. */
  children?: ReactNode;
}

interface ControlAriaProps {
  id: string;
  name: string;
  required: boolean;
  disabled: boolean;
  "aria-invalid": boolean;
  "aria-describedby"?: string;
  "aria-required"?: boolean;
}

export function FormField({
  label,
  name,
  type = "text",
  required = false,
  validate: validateFn,
  error: externalError,
  value,
  defaultValue = "",
  onChange,
  onBlur,
  options = [],
  placeholder,
  disabled = false,
  className = "",
  helperText,
  showSuccess = true,
  children,
}: FormFieldProps) {
  const [internalError, setInternalError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const fieldId = useId();
  const errorId = `${fieldId}-error`;
  const helperId = `${fieldId}-helper`;

  const isControlled = value !== undefined;
  const currentValue = isControlled ? value : uncontrolledValue;

  const error = externalError ?? internalError;
  const isValid = showSuccess && touched && !!currentValue && !error;

  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const newValue = e.target.value;
      if (!isControlled) {
        setUncontrolledValue(newValue);
      }
      onChange?.(newValue);
      if (touched && validateFn) {
        const err = validateFn(newValue);
        setInternalError(err);
      }
    },
    [isControlled, onChange, validateFn, touched]
  );

  const handleBlur = useCallback(
    (_e: FocusEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      setTouched(true);
      if (validateFn) {
        const err = validateFn(currentValue);
        setInternalError(err);
      }
      onBlur?.();
    },
    [currentValue, validateFn, onBlur]
  );

  const describedBy = error ? errorId : helperText ? helperId : undefined;

  const ariaProps: ControlAriaProps = {
    id: fieldId,
    name,
    required,
    disabled,
    "aria-invalid": !!error,
    "aria-describedby": describedBy,
    "aria-required": required || undefined,
  };

  const renderControl = () => {
    if (children) {
      if (!isValidElement(children)) {
        return children;
      }
      return cloneElement(
        children as React.ReactElement<Record<string, unknown>>,
        {
          ...ariaProps,
          ...(children.props as Record<string, unknown>),
        }
      );
    }

    if (type === "select") {
      return (
        <select
          {...ariaProps}
          value={currentValue}
          onChange={handleChange}
          onBlur={handleBlur}
          className={`w-full rounded-lg border bg-transparent px-3 py-2 pr-8 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 ${
            error
              ? "border-destructive focus-visible:ring-destructive"
              : isValid
              ? "border-emerald-500/60 focus-visible:ring-emerald-500/40"
              : "border-border focus-visible:ring-foreground/30"
          } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      );
    }

    if (type === "textarea") {
      return (
        <Textarea
          {...ariaProps}
          value={currentValue}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder={placeholder}
          error={error ?? undefined}
          showSuccess={isValid}
        />
      );
    }

    return (
      <Input
        {...ariaProps}
        type={type}
        value={currentValue}
        onChange={handleChange}
        onBlur={handleBlur}
        placeholder={placeholder}
        error={error ?? undefined}
        showSuccess={isValid}
      />
    );
  };

  return (
    <div className={`space-y-1.5 ${className}`}>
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
        {renderControl()}

        {isValid && !children && (
          <CheckCircle2
            size={14}
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-emerald-500"
          />
        )}
      </div>

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="flex items-center gap-1 text-xs text-destructive"
        >
          <AlertCircle size={12} aria-hidden="true" />
          {error}
        </p>
      ) : (
        helperText && (
          <p id={helperId} className="text-xs text-foreground-muted">
            {helperText}
          </p>
        )
      )}
    </div>
  );
}
