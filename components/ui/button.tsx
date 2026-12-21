import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 forced-color-adjust-none",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow hover:bg-primary/90 forced-colors:bg-[ButtonFace] forced-colors:text-[ButtonText] forced-colors:border forced-colors:border-[ButtonText]",
        primary:
          "bg-primary text-primary-foreground shadow hover:bg-primary/90 forced-colors:bg-[ButtonFace] forced-colors:text-[ButtonText] forced-colors:border forced-colors:border-[ButtonText]",
        destructive:
          "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90 forced-colors:bg-[ButtonFace] forced-colors:text-[ButtonText] forced-colors:border forced-colors:border-[ButtonText]",
        outline:
          "border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground forced-colors:border-[ButtonText] forced-colors:text-[ButtonText]",
        secondary:
          "bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80 forced-colors:bg-[ButtonFace] forced-colors:text-[ButtonText] forced-colors:border forced-colors:border-[ButtonText]",
        ghost:
          "hover:bg-accent hover:text-accent-foreground forced-colors:text-[ButtonText] forced-colors:hover:border forced-colors:hover:border-[ButtonText]",
        link: "text-primary underline-offset-4 hover:underline forced-colors:text-[LinkText]",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-md px-8",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

/**
 * Props for the {@link Button} component.
 *
 * Extends all native `<button>` attributes plus CVA variant props.
 */
export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /**
   * When `true`, the button renders its child element directly via Radix
   * `<Slot>`, merging props onto the child instead of rendering a `<button>`.
   * Useful for wrapping `<Link>` or other non-button elements with button styles.
   *
   * @default false
   */
  asChild?: boolean;
  /**
   * When `true`, displays a spinner inside the button and marks it as busy
   * (`aria-busy="true"`). The button is also disabled while loading to prevent
   * duplicate submissions.
   *
   * @default false
   */
  isLoading?: boolean;
}

/**
 * Button — the primary interactive element used throughout the app.
 *
 * Supports multiple visual variants (`default`, `destructive`, `outline`,
 * `secondary`, `ghost`, `link`) and sizes (`default`, `sm`, `lg`, `icon`).
 * Inherits all native `<button>` HTML attributes and forwards a ref.
 *
 * @example
 * // Default primary button
 * <Button onClick={handleTrade}>Place Order</Button>
 *
 * @example
 * // Destructive variant, small size
 * <Button variant="destructive" size="sm">Cancel</Button>
 *
 * @example
 * // Icon-only button
 * <Button variant="ghost" size="icon" aria-label="Close">
 *   <X className="h-4 w-4" />
 * </Button>
 *
 * @example
 * // Render as a Next.js Link (asChild)
 * <Button asChild variant="link">
 *   <Link href="/dashboard">Go to Dashboard</Link>
 * </Button>
 *
 * @see {@link https://storybook.stellarswipe.dev/?path=/docs/ui-button--docs Storybook — Button}
 */
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      isLoading = false,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const Comp = asChild ? Slot : "button";
    const isDisabled = disabled || isLoading;

    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={isDisabled}
        aria-busy={isLoading || undefined}
        aria-disabled={isDisabled || undefined}
        {...props}
      >
        {isLoading && (
          <span
            className="inline-flex h-4 w-4 animate-spin items-center justify-center"
            aria-hidden="true"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
              />
            </svg>
          </span>
        )}
        {children}
      </Comp>
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
