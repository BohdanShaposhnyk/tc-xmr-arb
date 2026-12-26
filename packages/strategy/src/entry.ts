import type {
  BotConfig,
  Direction,
  EdgeSnapshot,
  Marks,
  SwapQuote,
} from "@xmr-bot/protocol";
import { cmpDecimal } from "./amount.js";
import { assetsFromDirection, directionFromAssets } from "./assets.js";
import { computeEdge, edgeMeets } from "./edge.js";
import { applySwapBalances, breachesFloor } from "./inventory.js";
import { minOutForFairEdge, quoteMeetsMinOut } from "./min-out.js";
import { quoteExceedsClipLimits } from "./size.js";
import type {
  PoolDepth,
  SkipReason,
  StrategyInventory,
  TradeIntent,
} from "./types.js";
import { quoteAmountInDecimal, quoteAmountOutDecimal } from "./value.js";

export type EntryInput = {
  readonly quote: SwapQuote;
  readonly marks: Marks;
  readonly inventory: StrategyInventory;
  readonly config: BotConfig;
  readonly gasFeeRune: string;
  readonly poolDepth: PoolDepth | null;
  readonly halted: boolean;
  readonly stale: boolean;
  readonly killed: boolean;
  readonly roundOpen: boolean;
};

export type EntryDecision =
  | { readonly action: "enter"; readonly intent: TradeIntent; readonly edge: EdgeSnapshot }
  | { readonly action: "skip"; readonly reason: SkipReason; readonly edge: EdgeSnapshot | null };

export const decideEntry = (input: EntryInput): EntryDecision => {
  if (input.halted) {
    return { action: "skip", reason: "halted", edge: null };
  }
  if (input.stale) {
    return { action: "skip", reason: "stale", edge: null };
  }
  if (input.killed) {
    return { action: "skip", reason: "killed", edge: null };
  }
  if (input.roundOpen) {
    return { action: "skip", reason: "round_open", edge: null };
  }

  const edge = computeEdge({
    quote: input.quote,
    marks: input.marks,
    gasFeeRune: input.gasFeeRune,
    stale: input.stale,
  });
  if (!edgeMeets(edge, input.config.entryEdgeBps)) {
    return { action: "skip", reason: "edge_below_entry", edge };
  }

  const direction = directionFromAssets(
    input.quote.fromAsset,
    input.quote.toAsset,
  );
  const limitReason = quoteExceedsClipLimits({
    direction,
    quote: input.quote,
    marks: input.marks,
    inventory: input.inventory,
    config: input.config,
    gasFeeRune: input.gasFeeRune,
    poolDepth: input.poolDepth,
  });
  if (limitReason !== null) {
    return { action: "skip", reason: limitReason, edge };
  }

  const minOut = minOutForFairEdge({
    quote: input.quote,
    marks: input.marks,
    gasFeeRune: input.gasFeeRune,
    minNetBps: input.config.entryEdgeBps,
  });
  if (!quoteMeetsMinOut(input.quote, minOut)) {
    return { action: "skip", reason: "edge_below_entry", edge };
  }

  const next = applySwapBalances({
    balances: input.inventory.balances,
    direction,
    amountInDecimal: quoteAmountInDecimal(input.quote.amountIn),
    amountOutDecimal: quoteAmountOutDecimal(input.quote.expectedOut),
    gasFeeRune: input.gasFeeRune,
  });
  if (breachesFloor(next, input.inventory, input.config)) {
    return { action: "skip", reason: "inventory_floor", edge };
  }
  if (cmpDecimal(next.rune, input.config.gasReserveRune) < 0) {
    return { action: "skip", reason: "gas_reserve", edge };
  }

  const assets = assetsFromDirection(direction);
  return {
    action: "enter",
    edge,
    intent: {
      kind: "entry",
      direction,
      fromAsset: assets.fromAsset,
      toAsset: assets.toAsset,
      amountIn: input.quote.amountIn,
      minOut,
      quote: input.quote,
      edge,
    },
  };
};

export const pickEntryDirection = (
  left: EntryDecision,
  right: EntryDecision,
): EntryDecision => {
  if (left.action === "enter" && right.action === "enter") {
    return right.edge.netBps > left.edge.netBps ? right : left;
  }
  if (left.action === "enter") {
    return left;
  }
  return right;
};

export type { Direction };
