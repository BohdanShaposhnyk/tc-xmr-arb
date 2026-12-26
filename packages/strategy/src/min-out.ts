import type { Marks, SwapQuote } from "@xmr-bot/protocol";
import {
  addDecimal,
  applyBpsCeil,
  cmpDecimal,
  decimalToBaseUnitsCeil,
} from "./amount.js";
import { directionFromAssets } from "./assets.js";
import { computeEdge } from "./edge.js";
import { fairOutputDecimal, quoteAmountInDecimal } from "./value.js";

export type MinOutInput = {
  readonly quote: SwapQuote;
  readonly marks: Marks;
  readonly gasFeeRune: string;
  readonly minNetBps: number;
};

export const minOutForFairEdge = (input: MinOutInput): string => {
  const direction = directionFromAssets(
    input.quote.fromAsset,
    input.quote.toAsset,
  );
  const amountIn = quoteAmountInDecimal(input.quote.amountIn);
  const fairOut = fairOutputDecimal(direction, amountIn, input.marks);
  const edge = computeEdge({
    quote: input.quote,
    marks: input.marks,
    gasFeeRune: input.gasFeeRune,
  });
  const requiredBps = input.minNetBps + edge.gasBps;
  const requiredOut = applyBpsCeil(fairOut, requiredBps);
  return decimalToBaseUnitsCeil(requiredOut);
};

export const minOutForRoundTrip = (input: {
  readonly entryAmountIn: string;
  readonly entryFromRune: boolean;
  readonly entryGasRune: string;
  readonly closeGasRune: string;
  readonly minNetBps: number;
}): string => {
  const spent = quoteAmountInDecimal(input.entryAmountIn);
  const gas = input.entryFromRune
    ? addDecimal(input.entryGasRune, input.closeGasRune)
    : "0";
  const restore = addDecimal(spent, gas);
  const required = applyBpsCeil(restore, input.minNetBps);
  return decimalToBaseUnitsCeil(required);
};

export const quoteMeetsMinOut = (quote: SwapQuote, minOut: string): boolean =>
  cmpDecimal(quote.expectedOut, minOut) >= 0;

export const minOutIsBelowQuote = (quote: SwapQuote, minOut: string): boolean =>
  cmpDecimal(minOut, quote.expectedOut) < 0;
