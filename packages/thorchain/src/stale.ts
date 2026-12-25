import type { BlockHeight } from "@xmr-bot/protocol";

export const isQuoteFromLatestBlock = (
  quoteHeight: BlockHeight,
  latestHeight: BlockHeight,
): boolean => quoteHeight === latestHeight;

export const isQuoteStale = (
  quoteHeight: BlockHeight | null,
  latestHeight: BlockHeight | null,
): boolean => {
  if (quoteHeight === null || latestHeight === null) {
    return true;
  }
  return !isQuoteFromLatestBlock(quoteHeight, latestHeight);
};
