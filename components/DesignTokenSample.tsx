import React from 'react';

/**
 * DesignTokenSample
 *
 * A small showcase component that exercises the custom Tailwind design tokens
 * (colors, typography scale, spacing, radii, shadows) defined in tailwind.config.
 * It is intended as living documentation for contributors and as a visual
 * smoke test that the token configuration is wired up correctly.
 */
export const DesignTokenSample: React.FC = () => {
  const colorTokens = [
    { name: 'primary', className: 'bg-primary-500', text: 'text-white' },
    { name: 'primary-dark', className: 'bg-primary-700', text: 'text-white' },
    { name: 'secondary', className: 'bg-secondary-500', text: 'text-white' },
    { name: 'accent', className: 'bg-accent-500', text: 'text-white' },
    { name: 'success', className: 'bg-success-500', text: 'text-white' },
    { name: 'warning', className: 'bg-warning-500', text: 'text-neutral-900' },
    { name: 'danger', className: 'bg-danger-500', text: 'text-white' },
    { name: 'neutral', className: 'bg-neutral-500', text: 'text-white' },
  ];

  const typographyTokens = [
    { name: 'display', className: 'text-display font-display' },
    { name: 'heading-1', className: 'text-heading-1 font-display' },
    { name: 'heading-2', className: 'text-heading-2 font-display' },
    { name: 'heading-3', className: 'text-heading-3 font-sans' },
    { name: 'body', className: 'text-body font-sans' },
    { name: 'body-sm', className: 'text-body-sm font-sans' },
    { name: 'caption', className: 'text-caption font-sans' },
  ];

  const spacingTokens = [
    { name: 'xs', className: 'p-xs' },
    { name: 'sm', className: 'p-sm' },
    { name: 'md', className: 'p-md' },
    { name: 'lg', className: 'p-lg' },
    { name: 'xl', className: 'p-xl' },
    { name: '2xl', className: 'p-2xl' },
  ];

  const radiusTokens = [
    { name: 'sm', className: 'rounded-sm' },
    { name: 'md', className: 'rounded-md' },
    { name: 'lg', className: 'rounded-lg' },
    { name: 'xl', className: 'rounded-xl' },
    { name: 'full', className: 'rounded-full' },
  ];

  const shadowTokens = [
    { name: 'sm', className: 'shadow-sm' },
    { name: 'md', className: 'shadow-md' },
    { name: 'lg', className: 'shadow-lg' },
    { name: 'xl', className: 'shadow-xl' },
  ];

  return (
    <section
      className="mx-auto max-w-5xl space-y-lg bg-neutral-50 p-lg font-sans text-neutral-900"
      aria-labelledby="design-token-sample-heading"
    >
      <header className="space-y-sm">
        <h1
          id="design-token-sample-heading"
          className="text-heading-1 font-display text-primary-700"
        >
          Design Tokens
        </h1>
        <p className="text-body-sm text-neutral-600">
          This component demonstrates the custom Tailwind design tokens defined
          in <code className="rounded-sm bg-neutral-200 px-xs py-0.5">tailwind.config</code>.
        </p>
      </header>

      {/* Colors */}
      <div className="space-y-sm">
        <h2 className="text-heading-3 font-sans text-neutral-800">Colors</h2>
        <div className="grid grid-cols-2 gap-sm sm:grid-cols-4">
          {colorTokens.map((token) => (
            <div
              key={token.name}
              className={`flex h-20 items-end rounded-md p-sm shadow-sm ${token.className} ${token.text}`}
            >
              <span className="text-caption font-medium">{token.name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Typography */}
      <div className="space-y-sm">
        <h2 className="text-heading-3 font-sans text-neutral-800">Typography</h2>
        <div className="space-y-sm rounded-lg bg-white p-md shadow-md">
          {typographyTokens.map((token) => (
            <div key={token.name} className="flex items-baseline gap-md">
              <span className="w-24 shrink-0 text-caption text-neutral-500">
                {token.name}
              </span>
              <span className={token.className}>The quick brown fox</span>
            </div>
          ))}
        </div>
      </div>

      {/* Spacing */}
      <div className="space-y-sm">
        <h2 className="text-heading-3 font-sans text-neutral-800">Spacing</h2>
        <div className="flex flex-wrap items-end gap-sm rounded-lg bg-white p-md shadow-md">
          {spacingTokens.map((token) => (
            <div key={token.name} className="flex flex-col items-center gap-xs">
              <div
                className={`flex items-center justify-center rounded-sm bg-primary-100 text-caption text-primary-700 ${token.className}`}
              >
                {token.name}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Radii */}
      <div className="space-y-sm">
        <h2 className="text-heading-3 font-sans text-neutral-800">Border Radius</h2>
        <div className="flex flex-wrap gap-md rounded-lg bg-white p-md shadow-md">
          {radiusTokens.map((token) => (
            <div
              key={token.name}
              className={`flex h-16 w-16 items-center justify-center bg-secondary-100 text-caption text-secondary-700 ${token.className}`}
            >
              {token.name}
            </div>
          ))}
        </div>
      </div>

      {/* Shadows */}
      <div className="space-y-sm">
        <h2 className="text-heading-3 font-sans text-neutral-800">Shadows</h2>
        <div className="flex flex-wrap gap-lg rounded-lg bg-white p-lg">
          {shadowTokens.map((token) => (
            <div
              key={token.name}
              className={`flex h-16 w-24 items-center justify-center rounded-md bg-white text-caption text-neutral-700 ${token.className}`}
            >
              {token.name}
            </div>
          ))}
        </div>
      </div>

      {/* Example composition */}
      <div className="space-y-sm">
        <h2 className="text-heading-3 font-sans text-neutral-800">Example Card</h2>
        <article className="max-w-md space-y-sm rounded-xl bg-white p-lg shadow-lg">
          <h3 className="text-heading-3 font-display text-primary-700">
            Token-driven card
          </h3>
          <p className="text-body-sm text-neutral-600">
            Every color, font size, spacing value, radius, and shadow in this
            card comes from the design tokens.
          </p>
          <div className="flex gap-sm pt-xs">
            <button
              type="button"
              className="rounded-md bg-primary-500 px-md py-sm text-body-sm font-medium text-white shadow-sm transition-colors hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-300"
            >
              Primary action
            </button>
            <button
              type="button"
              className="rounded-md border border-neutral-300 bg-white px-md py-sm text-body-sm font-medium text-neutral-700 shadow-sm transition-colors hover:bg-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-300"
            >
              Secondary
            </button>
          </div>
        </article>
      </div>
    </section>
  );
};

export default DesignTokenSample;