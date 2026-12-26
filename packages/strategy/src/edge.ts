import type {
  Direction,
  EdgeSnapshot,
  Marks,
  SwapQuote,
} from "@xmr-bot/protocol";
import {
  addDecimal,
  baseUnitsToDecimal,
  bpsOf,
  cmpDecimal,
  ratioBpsFloor,
} from "./amount.js";
import { directionFromAssets } from "./assets.js";
import {
  clipUsdForDirection,
  fairOutputDecimal,
  quoteAmountInDecimal,
  quoteAmountOutDecimal,
  runeValueUsd,
} from "./value.js";

export type EdgeInput = {
  readonly quote: SwapQuote;
  readonly marks: Marks;
  readonly gasFeeRune: string;
  readonly stale?: boolean;
};

const feeBpsFromQuote = (quote: SwapQuote): number => {
  const expected = quoteAmountOutDecimal(quote.expectedOut);
  const fee = baseUnitsToDecimal(quote.feeAmount);
  const preFee = addDecimal(expected, fee);
  if (cmpDecimal(preFee, "0") <= 0) {
    return 0;
  }
  return bpsOf(fee, preFee);
};

export const computeEdge = (input: EdgeInput): EdgeSnapshot => {
  const direction = directionFromAssets(input.quote.fromAsset, input.quote.toAsset);
  const amountIn = quoteAmountInDecimal(input.quote.amountIn);
  const expectedOut = quoteAmountOutDecimal(input.quote.expectedOut);
  const fairOut = fairOutputDecimal(direction, amountIn, input.marks);
  const executableBps = ratioBpsFloor(expectedOut, fairOut);
  const clipUsd = clipUsdForDirection(direction, amountIn, input.marks);
  const gasUsd = runeValueUsd(input.gasFeeRune, input.marks);
  const gasBps = cmpDecimal(clipUsd, "0") <= 0 ? 0 : bpsOf(gasUsd, clipUsd);
  const feeBps = feeBpsFromQuote(input.quote);
  const slipBps = input.quote.slipBps;
  const grossBps = executableBps + feeBps + slipBps;
  const netBps = executableBps - gasBps;
  return {
    direction,
    grossBps,
    netBps,
    feeBps,
    slipBps,
    gasBps,
    stale: input.stale ?? false,
  };
};

export const edgeMeets = (edge: EdgeSnapshot, minNetBps: number): boolean =>
  !edge.stale && edge.netBps >= minNetBps;

export const betterEdge = (
  left: EdgeSnapshot | null,
  right: EdgeSnapshot | null,
): EdgeSnapshot | null => {
  if (left === null) {
    return right;
  }
  if (right === null) {
    return left;
  }
  return right.netBps > left.netBps ? right : left;
};

export const directionOf = (quote: SwapQuote): Direction =>
  directionFromAssets(quote.fromAsset, quote.toAsset);
