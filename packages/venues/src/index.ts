export const VENUES_PACKAGE = "@xmr-bot/venues" as const;

export type { BinanceMarkConfig } from "./marks.js";
export {
  BinanceMarkClient,
  createBinanceMarkClient,
  buildMarks,
  xmrPremiumIndexUrl,
  runeTickerUrl,
} from "./marks.js";
export { BinanceMarkError } from "./errors.js";
export {
  DEFAULT_STALE_MARK_MS,
  isMarkStale,
  isTimestampStale,
} from "./stale.js";
export { createBinancePoller } from "./poll.js";
export type { BinancePoller, BinancePollerConfig } from "./poll.js";
export type { FetchLike } from "./http.js";
