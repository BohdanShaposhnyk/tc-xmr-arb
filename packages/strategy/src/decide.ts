import type { BotConfig } from "@xmr-bot/protocol";
import { assetsFromDirection, quoteForDirection, reverseDirection } from "./assets.js";
import { decideClose } from "./close.js";
import { decideEntry, pickEntryDirection } from "./entry.js";
import { decideFlatten, flattenDirection } from "./flatten.js";
import { decideKill } from "./kill.js";
import type {
  OpenRoundView,
  StrategyDecision,
  StrategyInventory,
  StrategyMarket,
} from "./types.js";

export type DecideInput = {
  readonly market: StrategyMarket;
  readonly inventory: StrategyInventory;
  readonly config: BotConfig;
  readonly openRound: OpenRoundView | null;
  readonly killed: boolean;
  readonly mismatch: boolean;
};

export const decide = (input: DecideInput): StrategyDecision => {
  const kill = decideKill({
    inventory: input.inventory,
    config: input.config,
    balances: input.inventory.balances,
    mismatch: input.mismatch,
    flattenWouldExceedCap: false,
    closedRound: null,
  });
  const killed = input.killed || kill.kill;

  if (input.market.halt.halted) {
    return { action: "hold", reason: "halted" };
  }
  if (input.market.stale) {
    return { action: "hold", reason: "stale" };
  }

  if (input.openRound !== null) {
    const timedOut = input.market.nowMs >= input.openRound.round.timeoutAtMs;
    const reverse = quoteForDirection(
      input.market.quotes,
      reverseDirection(input.openRound.round.direction),
    );
    const close = decideClose({
      round: input.openRound,
      reverseQuote: reverse,
      marks: input.market.marks,
      inventory: input.inventory,
      config: input.config,
      gasFeeRune: input.market.gasFeeRune,
      halted: input.market.halt.halted,
    });
    if (close.ok && reverse !== null) {
      const assets = assetsFromDirection(
        reverseDirection(input.openRound.round.direction),
      );
      return {
        action: "trade",
        intent: {
          kind: "close",
          direction: reverseDirection(input.openRound.round.direction),
          fromAsset: assets.fromAsset,
          toAsset: assets.toAsset,
          amountIn: close.amountIn,
          minOut: close.minOut,
          quote: reverse,
          edge: null,
        },
      };
    }

    if (!timedOut) {
      return { action: "hold", reason: "close_target_missed" };
    }
    if (killed) {
      return { action: "hold", reason: "killed" };
    }

    const flattenDir = flattenDirection(
      input.inventory.balances,
      input.market.marks,
    );
    const flattenDirQuote =
      flattenDir === null
        ? null
        : quoteForDirection(input.market.quotes, flattenDir);
    const flatten = decideFlatten({
      quote: flattenDirQuote,
      marks: input.market.marks,
      inventory: input.inventory,
      config: input.config,
      gasFeeRune: input.market.gasFeeRune,
      halted: input.market.halt.halted,
      timedOut,
    });
    if (flatten.exceedsCap) {
      return { action: "kill", reason: "flatten_loss", flattenSkipped: true };
    }
    if (flatten.ok && flatten.direction !== null) {
      const quote = quoteForDirection(input.market.quotes, flatten.direction);
      if (quote !== null) {
        const assets = assetsFromDirection(flatten.direction);
        return {
          action: "trade",
          intent: {
            kind: "flatten",
            direction: flatten.direction,
            fromAsset: assets.fromAsset,
            toAsset: assets.toAsset,
            amountIn: flatten.amountIn,
            minOut: flatten.minOut,
            quote,
            edge: null,
          },
        };
      }
    }
    return { action: "hold", reason: flatten.reason ?? "timeout_waiting" };
  }

  if (killed) {
    return { action: "hold", reason: "killed" };
  }

  const runeQuote = input.market.quotes.runeToXmr;
  const xmrQuote = input.market.quotes.xmrToRune;
  const left =
    runeQuote === null
      ? ({ action: "skip", reason: "missing_quote", edge: null } as const)
      : decideEntry({
          quote: runeQuote,
          marks: input.market.marks,
          inventory: input.inventory,
          config: input.config,
          gasFeeRune: input.market.gasFeeRune,
          poolDepth: input.market.poolDepth,
          halted: input.market.halt.halted,
          stale: input.market.stale,
          killed,
          roundOpen: false,
        });
  const right =
    xmrQuote === null
      ? ({ action: "skip", reason: "missing_quote", edge: null } as const)
      : decideEntry({
          quote: xmrQuote,
          marks: input.market.marks,
          inventory: input.inventory,
          config: input.config,
          gasFeeRune: input.market.gasFeeRune,
          poolDepth: input.market.poolDepth,
          halted: input.market.halt.halted,
          stale: input.market.stale,
          killed,
          roundOpen: false,
        });
  const picked = pickEntryDirection(left, right);
  if (picked.action === "enter") {
    return { action: "trade", intent: picked.intent };
  }
  return { action: "hold", reason: picked.reason };
};
