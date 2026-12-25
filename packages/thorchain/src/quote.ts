import type { Asset, SwapQuote } from "@xmr-bot/protocol";
import { AssetSchema } from "@xmr-bot/protocol";
import type { QuoteSwapResponse } from "./schemas.js";

export const STREAMING_INTERVAL = "1";
export const STREAMING_QUANTITY = "1";

export const RUNE_ASSET = "THOR.RUNE";
export const XMR_SECURED_ASSET = "XMR-XMR";
export const XMR_POOL_ASSET = "XMR.XMR";

export type SwapQuoteRequest = {
  readonly fromAsset: string;
  readonly toAsset: string;
  readonly amountIn: string;
  readonly destination?: string;
  readonly height?: number;
};

export type ThorchainSwapQuote = {
  readonly fromAsset: string;
  readonly toAsset: string;
  readonly amountIn: string;
  readonly expectedOut: string;
  readonly slipBps: number;
  readonly feeAmount: string;
  readonly feeAsset: string;
  readonly recommendedMinOut: string;
  readonly height: number;
  readonly streamingInterval: 1;
  readonly streamingQuantity: 1;
  readonly quotedAtMs: number;
  readonly expiry: number;
  readonly memo: string | null;
};

export const quoteQuery = (
  request: SwapQuoteRequest,
): Record<string, string> => {
  const query: Record<string, string> = {
    from_asset: request.fromAsset,
    to_asset: request.toAsset,
    amount: request.amountIn,
    streaming_interval: STREAMING_INTERVAL,
    streaming_quantity: STREAMING_QUANTITY,
  };
  if (request.destination !== undefined) {
    query.destination = request.destination;
  }
  if (request.height !== undefined) {
    query.height = String(request.height);
  }
  return query;
};

export const mapQuoteResponse = (input: {
  readonly request: SwapQuoteRequest;
  readonly response: QuoteSwapResponse;
  readonly height: number;
  readonly quotedAtMs: number;
}): ThorchainSwapQuote => ({
  fromAsset: input.request.fromAsset,
  toAsset: input.request.toAsset,
  amountIn: input.request.amountIn,
  expectedOut: input.response.expected_amount_out,
  slipBps: input.response.fees.slippage_bps,
  feeAmount: input.response.fees.total,
  feeAsset: input.response.fees.asset,
  recommendedMinOut: input.response.expected_amount_out,
  height: input.height,
  streamingInterval: 1,
  streamingQuantity: 1,
  quotedAtMs: input.quotedAtMs,
  expiry: input.response.expiry,
  memo: input.response.memo ?? null,
});

const asProtocolAsset = (asset: string): Asset | null => {
  const parsed = AssetSchema.safeParse(asset);
  return parsed.success ? parsed.data : null;
};

export const toProtocolSwapQuote = (
  quote: ThorchainSwapQuote,
): SwapQuote | null => {
  const fromAsset = asProtocolAsset(quote.fromAsset);
  const toAsset = asProtocolAsset(quote.toAsset);
  const feeAsset = asProtocolAsset(quote.feeAsset);
  if (fromAsset === null || toAsset === null || feeAsset === null) {
    return null;
  }
  return {
    fromAsset,
    toAsset,
    amountIn: quote.amountIn,
    expectedOut: quote.expectedOut,
    slipBps: quote.slipBps,
    feeAmount: quote.feeAmount,
    feeAsset,
    recommendedMinOut: quote.recommendedMinOut,
    height: quote.height,
    streamingInterval: 1,
    streamingQuantity: 1,
    quotedAtMs: quote.quotedAtMs,
  };
};
