import type { Marks } from "@xmr-bot/protocol";
import type { BinanceMarkClient } from "./marks.js";
import { isMarkStale } from "./stale.js";

export type BinancePollerConfig = {
  readonly client: BinanceMarkClient;
  readonly intervalMs?: number;
  readonly staleMarkMs?: number;
  readonly nowMs?: () => number;
  readonly onMarks?: (marks: Marks | null, stale: boolean) => void;
  readonly onError?: (error: unknown) => void;
};

export type BinancePoller = {
  readonly start: () => void;
  readonly stop: () => void;
  readonly latest: () => Marks | null;
  readonly stale: () => boolean;
};

export const createBinancePoller = (
  config: BinancePollerConfig,
): BinancePoller => {
  const intervalMs = config.intervalMs ?? 2000;
  const nowMs = config.nowMs ?? Date.now;
  let timer: ReturnType<typeof setInterval> | null = null;
  let inFlight = false;
  let latest: Marks | null = null;

  const tick = async (): Promise<void> => {
    if (inFlight) {
      return;
    }
    inFlight = true;
    try {
      latest = await config.client.fetchMarks();
      config.onMarks?.(latest, isMarkStale(latest, nowMs(), config.staleMarkMs));
    } catch (error) {
      config.onError?.(error);
      config.onMarks?.(latest, isMarkStale(latest, nowMs(), config.staleMarkMs));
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
      }, intervalMs);
    },
    stop: () => {
      if (timer === null) {
        return;
      }
      clearInterval(timer);
      timer = null;
    },
    latest: () => latest,
    stale: () => isMarkStale(latest, nowMs(), config.staleMarkMs),
  };
};
