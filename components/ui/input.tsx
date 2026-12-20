import * as React from 'react';

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  /** Marks the field as invalid and applies error styling. */
  error?: boolean;
  /** Helper text rendered below the field. */
  helperText?: string;
  /** Id of the element describing this input (helper text or error message). */
  describedBy?: string;
}

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Marks the field as invalid and applies error styling. */
  error?: boolean;
  /** Helper text rendered below the field. */
  helperText?: string;
  /** Id of the element describing this textarea (helper text or error message). */
  describedBy?: string;
}

const baseFieldClasses =
  'w-full rounded-md border bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-500 transition-colors ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ' +
  'disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500 disabled:opacity-70 ' +
  'dark:bg-gray-900 dark:text-gray-100 dark:placeholder:text-gray-400 dark:disabled:bg-gray-800';

const normalBorderClasses =
  'border-gray-300 focus-visible:border-blue-600 focus-visible:ring-blue-600 ' +
  'dark:border-gray-600 dark:focus-visible:border-blue-400 dark:focus-visible:ring-blue-400';

const errorBorderClasses =
  'border-red-600 focus-visible:border-red-600 focus-visible:ring-red-600 ' +
  'dark:border-red-400 dark:focus-visible:border-red-400 dark:focus-visible:ring-red-400';

function joinClasses(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  function Input(
    { error = false, helperText, describedBy, className, id, 'aria-describedby': ariaDescribedBy, ...props },
    ref
  ) {
    const helperId = helperText && id ? `${id}-helper` : undefined;
    const describedByIds = [ariaDescribedBy, describedBy, helperId]
      .filter(Boolean)
      .join(' ');

    return (
      <div className="w-full">
        <input
          ref={ref}
          id={id}
          aria-invalid={error || undefined}
          aria-describedby={describedByIds || undefined}
          className={joinClasses(
            baseFieldClasses,
            error ? errorBorderClasses : normalBorderClasses,
            className
          )}
          {...props}
        />
        {helperText ? (
          <p
            id={helperId}
            className={joinClasses(
              'mt-1 text-xs',
              error ? 'text-red-600 dark:text-red-400' : 'text-gray-600 dark:text-gray-400'
            )}
          >
            {helperText}
          </p>
        ) : null}
      </div>
    );
  }
);

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea(
    { error = false, helperText, describedBy, className, id, 'aria-describedby': ariaDescribedBy, rows = 4, ...props },
    ref
  ) {
    const helperId = helperText && id ? `${id}-helper` : undefined;
    const describedByIds = [ariaDescribedBy, describedBy, helperId]
      .filter(Boolean)
      .join(' ');

    return (
      <div className="w-full">
        <textarea
          ref={ref}
          id={id}
          rows={rows}
          aria-invalid={error || undefined}
          aria-describedby={describedByIds || undefined}
          className={joinClasses(
            baseFieldClasses,
            'min-h-[80px] resize-y',
            error ? errorBorderClasses : normalBorderClasses,
            className
          )}
          {...props}
        />
        {helperText ? (
          <p
            id={helperId}
            className={joinClasses(
              'mt-1 text-xs',
              error ? 'text-red-600 dark:text-red-400' : 'text-gray-600 dark:text-gray-400'
            )}
          >
            {helperText}
          </p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
Textarea.displayName = 'Textarea';

export default Input;