import type { Marks, UnixMs } from "@xmr-bot/protocol";

export const DEFAULT_STALE_MARK_MS = 10_000;

export const isTimestampStale = (
  quotedAtMs: UnixMs,
  nowMs: UnixMs,
  staleMarkMs = DEFAULT_STALE_MARK_MS,
): boolean => nowMs - quotedAtMs > staleMarkMs;

export const isMarkStale = (
  marks: Marks | null,
  nowMs: UnixMs,
  staleMarkMs = DEFAULT_STALE_MARK_MS,
): boolean => {
  if (marks === null) {
    return true;
  }
  return (
    isTimestampStale(marks.xmrQuotedAtMs, nowMs, staleMarkMs) ||
    isTimestampStale(marks.runeQuotedAtMs, nowMs, staleMarkMs)
  );
};
