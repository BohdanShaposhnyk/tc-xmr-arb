export const THORCHAIN_PACKAGE = "@xmr-bot/thorchain" as const;

export type { ThorchainClientConfig } from "./client.js";
export {
  ThorchainClient,
  createThorchainClient,
} from "./client.js";
export type { ThorchainMarketSnapshot } from "./client.js";
export { ThorchainError, isPoolMissingError } from "./errors.js";
export {
  deriveXmrHaltState,
  normalizeMimir,
  scannerPaused,
} from "./halt.js";
export type { PoolRead } from "./halt.js";
export {
  parseBankBalances,
  toBagBalances,
  RUNE_DENOM,
  XMR_SECURED_DENOM,
} from "./balances.js";
export type { NativeBalances } from "./balances.js";
export {
  STREAMING_INTERVAL,
  STREAMING_QUANTITY,
  RUNE_ASSET,
  XMR_SECURED_ASSET,
  XMR_POOL_ASSET,
  quoteQuery,
  mapQuoteResponse,
  toProtocolSwapQuote,
} from "./quote.js";
export type { SwapQuoteRequest, ThorchainSwapQuote } from "./quote.js";
export { isQuoteFromLatestBlock, isQuoteStale } from "./stale.js";
export { createThorchainPoller } from "./poll.js";
export type {
  ThorchainPoller,
  ThorchainPollerConfig,
  ThorchainPollSnapshot,
} from "./poll.js";
export type { FetchLike } from "./http.js";
export type {
  ThorchainNetwork,
  ThorchainPool,
  ThorchainMimir,
} from "./schemas.js";
