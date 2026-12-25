import { divDecimal, type Marks } from "@xmr-bot/protocol";
import { BinanceMarkError } from "./errors.js";
import { PremiumIndexSchema, TickerPriceSchema } from "./schemas.js";
import type { FetchLike } from "./http.js";

export type BinanceMarkConfig = {
  readonly fapiUrl: string;
  readonly spotUrl: string;
  readonly fetchFn?: FetchLike;
  readonly nowMs?: () => number;
};

const trimTrailingSlash = (value: string): string =>
  value.endsWith("/") ? value.slice(0, -1) : value;

const getJson = async (fetchFn: FetchLike, url: string): Promise<unknown> => {
  const response = await fetchFn(url, {
    method: "GET",
    headers: {
      accept: "application/json",
      "cache-control": "no-cache",
    },
  });
  const text = await response.text();
  if (!response.ok) {
    throw new BinanceMarkError(
      `Binance HTTP ${response.status} for ${url}`,
      response.status,
    );
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new BinanceMarkError("Binance response was not JSON", response.status);
  }
};

export const xmrPremiumIndexUrl = (fapiUrl: string): string =>
  `${trimTrailingSlash(fapiUrl)}/fapi/v1/premiumIndex?symbol=XMRUSDT`;

export const runeTickerUrl = (spotUrl: string): string =>
  `${trimTrailingSlash(spotUrl)}/api/v3/ticker/price?symbol=RUNEUSDT`;

export const buildMarks = (input: {
  readonly xmrIndexUsd: string;
  readonly runeLastUsd: string;
  readonly xmrQuotedAtMs: number;
  readonly runeQuotedAtMs: number;
}): Marks => ({
  xmrIndexUsd: input.xmrIndexUsd,
  runeLastUsd: input.runeLastUsd,
  fairRunePerXmr: divDecimal(input.xmrIndexUsd, input.runeLastUsd, 12),
  xmrQuotedAtMs: input.xmrQuotedAtMs,
  runeQuotedAtMs: input.runeQuotedAtMs,
});

export class BinanceMarkClient {
  readonly #fapiUrl: string;
  readonly #spotUrl: string;
  readonly #fetchFn: FetchLike;
  readonly #nowMs: () => number;

  constructor(config: BinanceMarkConfig) {
    this.#fapiUrl = config.fapiUrl;
    this.#spotUrl = config.spotUrl;
    this.#fetchFn = config.fetchFn ?? ((input, init) => fetch(input, init));
    this.#nowMs = config.nowMs ?? Date.now;
  }

  async fetchMarks(): Promise<Marks> {
    const [xmrBody, runeBody] = await Promise.all([
      getJson(this.#fetchFn, xmrPremiumIndexUrl(this.#fapiUrl)),
      getJson(this.#fetchFn, runeTickerUrl(this.#spotUrl)),
    ]);
    const xmr = PremiumIndexSchema.parse(xmrBody);
    const rune = TickerPriceSchema.parse(runeBody);
    if (xmr.symbol !== "XMRUSDT") {
      throw new BinanceMarkError(`unexpected XMR symbol ${xmr.symbol}`);
    }
    if (rune.symbol !== "RUNEUSDT") {
      throw new BinanceMarkError(`unexpected RUNE symbol ${rune.symbol}`);
    }
    const quotedAtMs = this.#nowMs();
    return buildMarks({
      xmrIndexUsd: xmr.indexPrice,
      runeLastUsd: rune.price,
      xmrQuotedAtMs: quotedAtMs,
      runeQuotedAtMs: quotedAtMs,
    });
  }

  async fetchMarksOrNull(): Promise<Marks | null> {
    try {
      return await this.fetchMarks();
    } catch {
      return null;
    }
  }
}

export const createBinanceMarkClient = (
  config: BinanceMarkConfig,
): BinanceMarkClient => new BinanceMarkClient(config);
