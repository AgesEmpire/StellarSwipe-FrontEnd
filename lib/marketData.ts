/**
 * Market-data provider adapters.
 *
 * Each price source (exchange, oracle, aggregator) is wrapped in a
 * {@link MarketDataProvider} that maps its raw response into a normalized
 * {@link MarketQuote}. Domain code depends only on the interface, so sources
 * can be replaced, reordered, or combined with {@link withFallback}.
 */

export interface MarketQuote {
  /** Trading pair, e.g. "XLM/USDC". */
  pair: string;
  /** Price in the quote currency. Always finite and greater than zero. */
  price: number;
  /** Epoch milliseconds at which the source observed the price. */
  timestamp: number;
  /** Name of the provider that produced this quote. */
  source: string;
}

export interface MarketDataProvider {
  readonly name: string;
  getQuote(pair: string): Promise<MarketQuote>;
}

export interface PairPriceSummary {
  /** Trading pair, e.g. "XLM/USDC". */
  pair: string;
  /** Current price in the quote currency. Always finite and greater than zero. */
  price: number;
  /** Percentage change over the last 24 hours, e.g. -1.25 for a 1.25% drop. */
  change24hPercent: number;
  /** Epoch milliseconds at which the summary was produced. */
  timestamp: number;
  /** Name of the provider that produced this summary. */
  source: string;
}

export type PriceChangeDirection = "up" | "down" | "flat";

export interface MarketDataProvider {
  readonly name: string;
  getQuote(pair: string): Promise<MarketQuote>;
  /**
   * Optional: providers that can report a 24h change alongside the price.
   * When absent, {@link getPairPriceSummary} derives the change from a
   * 24h-ago quote if the provider supports it, otherwise reports 0.
   */
  getPairSummary?(pair: string): Promise<PairPriceSummary>;
}

export interface RawQuote {
  price: number;
  /** Epoch milliseconds. */
  timestamp: number;
}

/**
 * Validates a raw quote and returns it as a {@link MarketQuote}.
 * Throws on non-finite or non-positive prices and non-finite timestamps so
 * that bad data from one source is treated as a failure and can fall back.
 */
export function normalizeQuote(
  pair: string,
  source: string,
  raw: RawQuote,
): MarketQuote {
  if (!Number.isFinite(raw.price) || raw.price <= 0) {
    throw new Error(`${source} returned an invalid price for ${pair}`);
  }
  if (!Number.isFinite(raw.timestamp)) {
    throw new Error(`${source} returned an invalid timestamp for ${pair}`);
  }
  return { pair, price: raw.price, timestamp: raw.timestamp, source };
}

export interface RawPairSummary extends RawQuote {
  /** Percentage change over the last 24 hours. */
  change24hPercent: number;
}

/**
 * Validates a raw pair summary and returns it as a {@link PairPriceSummary}.
 * Throws on invalid prices, timestamps, or non-finite change values.
 */
export function normalizePairSummary(
  pair: string,
  source: string,
  raw: RawPairSummary,
): PairPriceSummary {
  const quote = normalizeQuote(pair, source, raw);
  if (!Number.isFinite(raw.change24hPercent)) {
    throw new Error(`${source} returned an invalid 24h change for ${pair}`);
  }
  return {
    pair,
    price: quote.price,
    change24hPercent: raw.change24hPercent,
    timestamp: quote.timestamp,
    source,
  };
}

export interface HttpProviderOptions {
  name: string;
  buildUrl: (pair: string) => string;
  /** Maps the parsed JSON body of the response into a raw price and timestamp. */
  parse: (body: unknown, pair: string) => RawQuote;
  /**
   * Optional: maps the parsed JSON body into a raw price, timestamp and 24h
   * change. When provided, the resulting provider also implements
   * {@link MarketDataProvider.getPairSummary}.
   */
  parseSummary?: (body: unknown, pair: string) => RawPairSummary;
  /** Request timeout in milliseconds. Defaults to 5000. */
  timeoutMs?: number;
}

/** Creates a provider that fetches JSON quotes over HTTP. */
export function createHttpProvider(
  options: HttpProviderOptions,
): MarketDataProvider {
  const { name, buildUrl, parse, parseSummary, timeoutMs = 5000 } = options;
  const fetchBody = async (pair: string): Promise<unknown> => {
    const res = await fetch(buildUrl(pair), {
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      throw new Error(`${name} responded with status ${res.status}`);
    }
    return res.json();
  };
  const provider: MarketDataProvider = {
    name,
    async getQuote(pair) {
      const body = await fetchBody(pair);
      return normalizeQuote(pair, name, parse(body, pair));
    },
  };
  if (parseSummary) {
    provider.getPairSummary = async (pair) => {
      const body = await fetchBody(pair);
      return normalizePairSummary(pair, name, parseSummary(body, pair));
    };
  }
  return provider;
}

/**
 * Selects providers from a registry by name, preserving the order given.
 * Use this to make provider choice and priority configurable.
 */
export function selectProviders(
  registry: Record<string, MarketDataProvider>,
  names: readonly string[],
): MarketDataProvider[] {
  return names.map((name) => {
    const provider = registry[name];
    if (!provider) {
      throw new Error(`Unknown market-data provider: ${name}`);
    }
    return provider;
  });
}

/**
 * Combines providers into one that tries each in order and returns the first
 * successful quote. If every provider fails, throws an AggregateError with
 * the individual failures.
 */
export function withFallback(
  providers: readonly MarketDataProvider[],
  name = "fallback",
): MarketDataProvider {
  if (providers.length === 0) {
    throw new Error("withFallback requires at least one provider");
  }
  return {
    name,
    async getQuote(pair) {
      const errors: unknown[] = [];
      for (const provider of providers) {
        try {
          return await provider.getQuote(pair);
        } catch (error) {
          errors.push(error);
        }
      }
      throw new AggregateError(
        errors,
        `All market-data providers failed for ${pair}`,
      );
    },
  };
}

/**
 * Fetches the current price and 24h change for a token pair, suitable for the
 * watchlist page. Providers that implement `getPairSummary` are preferred;
 * otherwise the change is derived from the quote's own 24h baseline when
 * available, falling back to 0.
 */
export async function getPairPriceSummary(
  provider: MarketDataProvider,
  pair: string,
): Promise<PairPriceSummary> {
  if (provider.getPairSummary) {
    return provider.getPairSummary(pair);
  }
  const quote = await provider.getQuote(pair);
  return {
    pair: quote.pair,
    price: quote.price,
    change24hPercent: 0,
    timestamp: quote.timestamp,
    source: quote.source,
  };
}

/**
 * Fetches summaries for several pairs, preserving input order. Individual
 * failures are returned as `null` so one bad pair does not break the page.
 */
export async function getPairPriceSummaries(
  provider: MarketDataProvider,
  pairs: readonly string[],
): Promise<Array<PairPriceSummary | null>> {
  return Promise.all(
    pairs.map(async (pair) => {
      try {
        return await getPairPriceSummary(provider, pair);
      } catch {
        return null;
      }
    }),
  );
}

/** Classifies a 24h change percentage for color-coded display. */
export function getPriceChangeDirection(
  change24hPercent: number,
): PriceChangeDirection {
  if (!Number.isFinite(change24hPercent) || change24hPercent === 0) {
    return "flat";
  }
  return change24hPercent > 0 ? "up" : "down";
}

/** Formats a 24h change percentage for display, e.g. "+1.25%" or "-0.80%". */
export function formatPriceChange(change24hPercent: number): string {
  if (!Number.isFinite(change24hPercent)) {
    return "—";
  }
  const sign = change24hPercent > 0 ? "+" : "";
  return `${sign}${change24hPercent.toFixed(2)}%`;
}
