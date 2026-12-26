import type { BotConfig, Direction, Marks, SwapQuote } from "@xmr-bot/protocol";
import {
  cmpDecimal,
  decimalToBaseUnitsFloor,
  divDecimal,
  minDecimal,
  mulDecimal,
  numberToDecimal,
  pctOf,
} from "./amount.js";
import { computeEdge } from "./edge.js";
import { availableInputDecimal } from "./inventory.js";
import type {
  PoolDepth,
  SizeResult,
  SkipReason,
  StrategyInventory,
} from "./types.js";
import {
  clipUsdForDirection,
  quoteAmountInDecimal,
  usdToRune,
  usdToXmr,
} from "./value.js";

export type SizeInput = {
  readonly direction: Direction;
  readonly quote: SwapQuote;
  readonly marks: Marks;
  readonly inventory: StrategyInventory;
  readonly config: BotConfig;
  readonly gasFeeRune: string;
  readonly poolDepth: PoolDepth | null;
};

const gapTakePct = (config: BotConfig): number =>
  (config.gapTakeMinPct + config.gapTakeMaxPct) / 2;

const capAmountDecimal = (
  direction: Direction,
  capUsd: string,
  marks: Marks,
): string =>
  direction === "rune_to_xmr" ? usdToRune(capUsd, marks) : usdToXmr(capUsd, marks);

const quotedGapDecimal = (input: SizeInput, available: string): string => {
  if (input.poolDepth === null) {
    return available;
  }
  const edge = computeEdge({
    quote: input.quote,
    marks: input.marks,
    gasFeeRune: input.gasFeeRune,
  });
  const depth =
    input.direction === "rune_to_xmr" ? input.poolDepth.rune : input.poolDepth.xmr;
  const gapBps = Math.abs(edge.grossBps);
  if (gapBps === 0) {
    return "0";
  }
  return mulDecimal(depth, divDecimal(numberToDecimal(gapBps), "10000"));
};

const slipLimitedDecimal = (input: SizeInput, quotedIn: string): string => {
  const edge = computeEdge({
    quote: input.quote,
    marks: input.marks,
    gasFeeRune: input.gasFeeRune,
  });
  if (edge.netBps >= input.config.entryEdgeBps) {
    return quotedIn;
  }
  const shortfall = input.config.entryEdgeBps - edge.netBps;
  if (edge.slipBps <= 0 || shortfall >= edge.slipBps) {
    return quotedIn;
  }
  const targetSlip = edge.slipBps - shortfall;
  return mulDecimal(
    quotedIn,
    divDecimal(numberToDecimal(targetSlip), numberToDecimal(edge.slipBps)),
  );
};

export const computeClipSize = (input: SizeInput): SizeResult => {
  const available = availableInputDecimal({
    balances: input.inventory.balances,
    direction: input.direction,
    gasFeeRune: input.gasFeeRune,
    config: input.config,
    inventory: input.inventory,
  });
  if (cmpDecimal(available, "0") <= 0) {
    return { ok: false, reason: "inventory" };
  }

  const quotedIn = quoteAmountInDecimal(input.quote.amountIn);
  const capUsd = numberToDecimal(input.config.liveCapUsd);
  const capAmount = capAmountDecimal(input.direction, capUsd, input.marks);
  const gapAmount = pctOf(quotedGapDecimal(input, available), gapTakePct(input.config));
  const slipAmount = slipLimitedDecimal(input, quotedIn);

  let amount = minDecimal(available, capAmount);
  amount = minDecimal(amount, gapAmount);
  amount = minDecimal(amount, slipAmount);
  amount = minDecimal(amount, quotedIn);

  const clipUsd = clipUsdForDirection(input.direction, amount, input.marks);
  if (cmpDecimal(clipUsd, numberToDecimal(input.config.minClipUsd)) < 0) {
    return { ok: false, reason: "clip_below_min" };
  }

  const amountIn = decimalToBaseUnitsFloor(amount);
  if (amountIn === "0") {
    return { ok: false, reason: "clip_below_min" };
  }

  return {
    ok: true,
    amountIn,
    amountInDecimal: amount,
    clipUsd,
  };
};

export const quoteExceedsClipLimits = (input: SizeInput): SkipReason | null => {
  const available = availableInputDecimal({
    balances: input.inventory.balances,
    direction: input.direction,
    gasFeeRune: input.gasFeeRune,
    config: input.config,
    inventory: input.inventory,
  });
  const quotedIn = quoteAmountInDecimal(input.quote.amountIn);
  const capAmount = capAmountDecimal(
    input.direction,
    numberToDecimal(input.config.liveCapUsd),
    input.marks,
  );
  const gapAmount = pctOf(
    quotedGapDecimal(input, available),
    gapTakePct(input.config),
  );
  const maxAllowed = minDecimal(
    available,
    minDecimal(capAmount, gapAmount),
  );
  if (cmpDecimal(quotedIn, maxAllowed) > 0) {
    return "inventory";
  }
  const clipUsd = clipUsdForDirection(input.direction, quotedIn, input.marks);
  if (cmpDecimal(clipUsd, numberToDecimal(input.config.minClipUsd)) < 0) {
    return "clip_below_min";
  }
  return null;
};
