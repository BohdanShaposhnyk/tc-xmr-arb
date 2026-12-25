import type { ThorchainClient, ThorchainMarketSnapshot } from "./client.js";
import type { ThorchainSwapQuote } from "./quote.js";
import { RUNE_ASSET, XMR_SECURED_ASSET } from "./quote.js";
import { isQuoteStale } from "./stale.js";

export type ThorchainPollerConfig = {
  readonly client: ThorchainClient;
  readonly quoteRuneAmount: string;
  readonly quoteXmrAmount: string;
  readonly destination?: string;
  readonly heightPollMs?: number;
  readonly onSnapshot?: (snapshot: ThorchainPollSnapshot) => void;
  readonly onError?: (error: unknown) => void;
};

export type ThorchainPollSnapshot = {
  readonly market: ThorchainMarketSnapshot;
  readonly runeToXmr: ThorchainSwapQuote | null;
  readonly xmrToRune: ThorchainSwapQuote | null;
  readonly quoteError: string | null;
  readonly quotesStale: boolean;
};

export type ThorchainPoller = {
  readonly start: () => void;
  readonly stop: () => void;
  readonly latest: () => ThorchainPollSnapshot | null;
};

const quoteOrError = async (
  work: () => Promise<ThorchainSwapQuote>,
): Promise<{ quote: ThorchainSwapQuote | null; error: string | null }> => {
  try {
    return { quote: await work(), error: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : "quote failed";
    return { quote: null, error: message };
  }
};

export const createThorchainPoller = (
  config: ThorchainPollerConfig,
): ThorchainPoller => {
  const heightPollMs = config.heightPollMs ?? 2000;
  let timer: ReturnType<typeof setInterval> | null = null;
  let inFlight = false;
  let lastHeight: number | null = null;
  let latest: ThorchainPollSnapshot | null = null;

  const refresh = async (height: number): Promise<void> => {
    const market = await config.client.readMarketSnapshot();
    const destination = config.destination;
    const runeQuote = await quoteOrError(() =>
      config.client.quoteSwap({
        fromAsset: RUNE_ASSET,
        toAsset: XMR_SECURED_ASSET,
        amountIn: config.quoteRuneAmount,
        height,
        ...(destination === undefined ? {} : { destination }),
      }),
    );
    const xmrQuote = await quoteOrError(() =>
      config.client.quoteSwap({
        fromAsset: XMR_SECURED_ASSET,
        toAsset: RUNE_ASSET,
        amountIn: config.quoteXmrAmount,
        height,
        ...(destination === undefined ? {} : { destination }),
      }),
    );
    const quoteError = runeQuote.error ?? xmrQuote.error;
    latest = {
      market,
      runeToXmr: runeQuote.quote,
      xmrToRune: xmrQuote.quote,
      quoteError,
      quotesStale:
        isQuoteStale(runeQuote.quote?.height ?? null, market.height) ||
        isQuoteStale(xmrQuote.quote?.height ?? null, market.height),
    };
    config.onSnapshot?.(latest);
  };

  const tick = async (): Promise<void> => {
    if (inFlight) {
      return;
    }
    inFlight = true;
    try {
      const height = await config.client.getLatestHeight();
      if (lastHeight === height) {
        return;
      }
      lastHeight = height;
      await refresh(height);
    } catch (error) {
      config.onError?.(error);
    } finally {
      inFlight = false;
    }
  };

  return {
    start: () => {
      if (timer !== null) {
        return;
      }
      void tick();
      timer = setInterval(() => {
        void tick();
      }, heightPollMs);
    },
    stop: () => {
      if (timer === null) {
        return;
      }
      clearInterval(timer);
      timer = null;
    },
    latest: () => latest,
  };
};
