import type { Config } from "tailwindcss";

/**
 * StellarSwipe design-token registry.
 * All colors, spacing extensions, and font-size overrides live here.
 * Components MUST reference these tokens instead of hardcoded values.
 * See CONTRIBUTING.md for the full convention.
 */
const config: Config = {
  darkMode: ["class", ".dark"],
  content: [
    "./index.html",
    "./src/**/*.{ts,tsx,js,jsx}",
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./hooks/**/*.{ts,tsx}",
    "./stories/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // ── Surfaces ───────────────────────────────────────────────
        background:    "hsl(var(--background) / <alpha-value>)",
        surface:       "hsl(var(--surface) / <alpha-value>)",
        "surface-high":"hsl(var(--surface-high) / <alpha-value>)",
        overlay:       "hsl(var(--overlay) / <alpha-value>)",

        // ── Text ───────────────────────────────────────────────────
        foreground:           "hsl(var(--foreground) / <alpha-value>)",
        "foreground-muted":   "hsl(var(--foreground-muted) / <alpha-value>)",
        "foreground-subtle":  "hsl(var(--foreground-subtle) / <alpha-value>)",

        // ── Borders & inputs ───────────────────────────────────────
        border:         "hsl(var(--border) / <alpha-value>)",
        "border-strong":"hsl(var(--border-strong) / <alpha-value>)",
        input:          "hsl(var(--input) / <alpha-value>)",
        ring:           "hsl(var(--ring) / <alpha-value>)",

        // ── Semantic accents ───────────────────────────────────────
        "accent-primary": "hsl(var(--accent-primary) / <alpha-value>)",
        "accent-sky":     "hsl(var(--accent-sky) / <alpha-value>)",
        "accent-success": "hsl(var(--accent-success) / <alpha-value>)",
        "accent-danger":  "hsl(var(--accent-danger) / <alpha-value>)",
        "accent-warning": "hsl(var(--accent-warning) / <alpha-value>)",
        "accent-market":  "hsl(var(--accent-market) / <alpha-value>)",

        // ── shadcn/ui compat aliases ───────────────────────────────
        card:        "hsl(var(--card) / <alpha-value>)",
        popover:     "hsl(var(--popover) / <alpha-value>)",
        primary:     "hsl(var(--primary) / <alpha-value>)",
        secondary:   "hsl(var(--secondary) / <alpha-value>)",
        muted:       "hsl(var(--muted) / <alpha-value>)",
        accent:      "hsl(var(--accent) / <alpha-value>)",
        destructive: "hsl(var(--destructive) / <alpha-value>)",
      },

      borderRadius: {
        DEFAULT: "var(--radius)",
        sm: "calc(var(--radius) - 0.25rem)",
        lg: "calc(var(--radius) + 0.25rem)",
        xl: "calc(var(--radius) + 0.5rem)",
        "2xl": "calc(var(--radius) + 1rem)",
      },

      zIndex: {
        dropdown: "var(--z-dropdown)",
        sticky:   "var(--z-sticky)",
        overlay:  "var(--z-overlay)",
        modal:    "var(--z-modal)",
        toast:    "var(--z-toast)",
        loading:  "var(--z-loading)",
      },

      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },

      fontSize: {
        xs: ["0.75rem", { lineHeight: "1rem" }],
        sm: ["0.875rem", { lineHeight: "1.25rem" }],
        base: ["1rem", { lineHeight: "1.5rem" }],
        lg: ["1.125rem", { lineHeight: "1.75rem" }],
        xl: ["1.25rem", { lineHeight: "1.75rem" }],
        "2xl": ["1.5rem", { lineHeight: "2rem" }],
        "3xl": ["1.875rem", { lineHeight: "2.25rem" }],
        "4xl": ["2.25rem", { lineHeight: "2.5rem" }],
        "5xl": ["3rem", { lineHeight: "1.1" }],
      },

      fontWeight: {
        normal: "400",
        medium: "500",
        semibold: "600",
        bold: "700",
      },

      spacing: {
        "4.5": "1.125rem",
        "13": "3.25rem",
        "15": "3.75rem",
        "18": "4.5rem",
        "22": "5.5rem",
        "30": "7.5rem",
        gutter: "var(--spacing-gutter)",
        "section-y": "var(--spacing-section-y)",
      },

      boxShadow: {
        sm: "0 1px 2px 0 hsl(var(--shadow-color) / 0.08)",
        DEFAULT: "0 2px 8px -2px hsl(var(--shadow-color) / 0.12)",
        md: "0 4px 16px -4px hsl(var(--shadow-color) / 0.16)",
        lg: "0 8px 32px -8px hsl(var(--shadow-color) / 0.24)",
      },

      transitionDuration: {
        fast: "120ms",
        DEFAULT: "200ms",
        slow: "320ms",
      },

      // ── Skeleton / shimmer ─────────────────────────────────────
      colors: {
        skeleton: "hsl(var(--skeleton) / <alpha-value>)",
        "skeleton-highlight": "hsl(var(--skeleton-highlight) / <alpha-value>)",
      },

      backgroundImage: {
        "skeleton-shimmer":
          "linear-gradient(90deg, hsl(var(--skeleton) / 0) 0%, hsl(var(--skeleton-highlight) / 0.6) 50%, hsl(var(--skeleton) / 0) 100%)",
      },

      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },

      animation: {
        shimmer: "shimmer 1.6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
