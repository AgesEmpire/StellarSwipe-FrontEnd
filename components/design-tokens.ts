/**
 * Centralized design tokens for StellarSwipe.
 *
 * All values are Tailwind-compatible and map to the CSS custom properties
 * defined in `app/globals.css`. Import directly in components or use as
 * reference when building new features.
 */

/* ── Spacing scale (rem) ──────────────────────────────────────────────── */
export const spacing = {
  0: "0",
  px: "1px",
  0.5: "0.125rem",
  1: "0.25rem",
  1.5: "0.375rem",
  2: "0.5rem",
  2.5: "0.625rem",
  3: "0.75rem",
  3.5: "0.875rem",
  4: "1rem",
  5: "1.25rem",
  6: "1.5rem",
  7: "1.75rem",
  8: "2rem",
  9: "2.25rem",
  10: "2.5rem",
  11: "2.75rem",
  12: "3rem",
  14: "3.5rem",
  16: "4rem",
  20: "5rem",
  24: "6rem",
  28: "7rem",
  32: "8rem",
  36: "9rem",
  40: "10rem",
  44: "11rem",
  48: "12rem",
  52: "13rem",
  56: "14rem",
  60: "15rem",
  64: "16rem",
  72: "18rem",
  80: "20rem",
  96: "24rem",
} as const;

/* ── Typography ───────────────────────────────────────────────────────── */
export const fontFamily = {
  sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
  mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
} as const;

export const fontSize = {
  xs: ["0.75rem", { lineHeight: "1rem" }],
  sm: ["0.875rem", { lineHeight: "1.25rem" }],
  base: ["1rem", { lineHeight: "1.5rem" }],
  lg: ["1.125rem", { lineHeight: "1.75rem" }],
  xl: ["1.25rem", { lineHeight: "1.75rem" }],
  "2xl": ["1.5rem", { lineHeight: "2rem" }],
  "3xl": ["1.875rem", { lineHeight: "2.25rem" }],
  "4xl": ["2.25rem", { lineHeight: "2.5rem" }],
  "5xl": ["3rem", { lineHeight: "1" }],
  "6xl": ["3.75rem", { lineHeight: "1" }],
} as const;

export const fontWeight = {
  normal: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
  extrabold: "800",
} as const;

export const lineHeight = {
  none: "1",
  tight: "1.25",
  snug: "1.375",
  normal: "1.5",
  relaxed: "1.625",
  loose: "2",
} as const;

export const letterSpacing = {
  tighter: "-0.05em",
  tight: "-0.025em",
  normal: "0em",
  wide: "0.025em",
  wider: "0.05em",
  widest: "0.1em",
} as const;

export const typography = {
  fontFamily,
  fontSize,
  fontWeight,
  lineHeight,
  letterSpacing,
} as const;

/* ── Color tokens ─────────────────────────────────────────────────────── */
export const colors = {
  transparent: "transparent",
  current: "currentColor",
  white: "#ffffff",
  black: "#000000",

  background: "var(--background)",
  foreground: "var(--foreground)",
  "foreground-muted": "var(--foreground-muted)",
  "foreground-subtle": "var(--foreground-subtle)",

  surface: "var(--surface)",
  "surface-high": "var(--surface-high)",

  border: "var(--border)",
  "border-strong": "var(--border-strong)",

  input: "var(--input)",
  ring: "var(--ring)",

  accent: {
    primary: "var(--accent-primary)",
    "primary-hover": "var(--accent-primary-hover)",
    "primary-foreground": "var(--accent-primary-foreground)",
    sky: "var(--accent-sky)",
    success: "var(--accent-success)",
    danger: "var(--accent-danger)",
    warning: "var(--accent-warning)",
    market: "var(--accent-market)",
  },

  overlay: "var(--overlay)",
} as const;

/* ── Component tokens ─────────────────────────────────────────────────── */
export const borderRadius = {
  none: "0",
  sm: "0.375rem",
  md: "0.5rem",
  lg: "0.75rem",
  xl: "1rem",
  "2xl": "1.25rem",
  full: "9999px",
} as const;

export const boxShadow = {
  none: "none",
  sm: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
  md: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
  lg: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
  xl: "0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)",
  focus: "0 0 0 2px var(--ring)",
} as const;

export const transitionDuration = {
  fast: "150ms",
  base: "200ms",
  slow: "300ms",
} as const;

export const transitionTimingFunction = {
  standard: "cubic-bezier(0.4, 0, 0.2, 1)",
  in: "cubic-bezier(0.4, 0, 1, 1)",
  out: "cubic-bezier(0, 0, 0.2, 1)",
} as const;

export const zIndex = {
  base: "0",
  dropdown: "10",
  sticky: "20",
  overlay: "30",
  modal: "40",
  toast: "50",
} as const;

export const components = {
  borderRadius,
  boxShadow,
  transitionDuration,
  transitionTimingFunction,
  zIndex,
} as const;

/* ── Button tokens ────────────────────────────────────────────────────── */
export const button = {
  sizes: {
    sm: { height: "2rem", paddingX: "0.75rem", fontSize: "0.875rem", gap: "0.375rem" },
    md: { height: "2.5rem", paddingX: "1rem", fontSize: "1rem", gap: "0.5rem" },
    lg: { height: "3rem", paddingX: "1.5rem", fontSize: "1.125rem", gap: "0.625rem" },
  },
  variants: {
    primary: {
      background: "var(--accent-primary)",
      foreground: "var(--accent-primary-foreground)",
      border: "transparent",
    },
    secondary: {
      background: "var(--surface-high)",
      foreground: "var(--foreground)",
      border: "var(--border-strong)",
    },
    ghost: {
      background: "transparent",
      foreground: "var(--foreground)",
      border: "transparent",
    },
  },
} as const;

export type ButtonSize = keyof typeof button.sizes;
export type ButtonVariant = keyof typeof button.variants;

/* ── Combined export ──────────────────────────────────────────────────── */
export const designTokens = {
  spacing,
  typography,
  colors,
  components,
  button,
} as const;

export type DesignTokens = typeof designTokens;
