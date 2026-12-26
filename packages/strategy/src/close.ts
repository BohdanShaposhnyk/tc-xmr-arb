import type { BotConfig, Marks, SwapQuote } from "@xmr-bot/protocol";
import {
  addDecimal,
  baseUnitsToDecimal,
  bpsOf,
  cmpDecimal,
  decimalToBaseUnitsCeil,
  divDecimal,
  minDecimal,
  mulDecimal,
  subDecimal,
} from "./amount.js";
import { reverseDirection } from "./assets.js";
import { availableInputDecimal } from "./inventory.js";
import { closeTargetBps } from "./skew.js";
import type { OpenRoundView, SkipReason, StrategyInventory } from "./types.js";
import {
  clipUsdForDirection,
  quoteAmountInDecimal,
  quoteAmountOutDecimal,
  runeValueUsd,
  xmrValueUsd,
} from "./value.js";

export type CloseCheck = {
  readonly ok: boolean;
  readonly reason: SkipReason | null;
  readonly amountIn: string;
  readonly amountInDecimal: string;
  readonly minOut: string;
  readonly netBps: number;
  readonly targetBps: number;
};

const failed = (
  reason: SkipReason,
  targetBps = 0,
): CloseCheck => ({
  ok: false,
  reason,
  amountIn: "0",
  amountInDecimal: "0",
  minOut: "0",
  netBps: 0,
  targetBps,
});

export const restoreSpentDecimal = (input: {
  readonly round: OpenRoundView;
  readonly closeGasRune: string;
}): string => {
  const spent = quoteAmountInDecimal(input.round.entryAmountIn);
  if (input.round.round.direction === "rune_to_xmr") {
    return addDecimal(
      spent,
      addDecimal(input.round.entryGasRune, input.closeGasRune),
    );
  }
  return spent;
};

export const reverseRateOutPerIn = (quote: SwapQuote): string => {
  const quotedIn = quoteAmountInDecimal(quote.amountIn);
  const quotedOut = quoteAmountOutDecimal(quote.expectedOut);
  if (cmpDecimal(quotedIn, "0") <= 0) {
    return "0";
  }
  return divDecimal(quotedOut, quotedIn);
};

export const closeAmountInDecimal = (input: {
  readonly round: OpenRoundView;
  readonly reverseQuote: SwapQuote;
  readonly closeGasRune: string;
}): string => {
  const received = quoteAmountOutDecimal(input.round.entryAmountOut);
  const rate = reverseRateOutPerIn(input.reverseQuote);
  if (cmpDecimal(rate, "0") <= 0) {
    return received;
  }
  const restoreOut = restoreSpentDecimal({
    round: input.round,
    closeGasRune: input.closeGasRune,
  });
  const neededIn = divDecimal(restoreOut, rate);
  return baseUnitsToDecimal(decimalToBaseUnitsCeil(neededIn));
};

const leftoverValueUsd = (input: {
  readonly round: OpenRoundView;
  readonly leftoverDecimal: string;
  readonly marks: Marks;
}): string =>
  input.round.round.direction === "rune_to_xmr"
    ? xmrValueUsd(input.leftoverDecimal, input.marks)
    : runeValueUsd(input.leftoverDecimal, input.marks);

export const closeNetBps = (input: {
  readonly round: OpenRoundView;
  readonly reverseQuote: SwapQuote;
  readonly closeGasRune: string;
  readonly marks: Marks;
}): number => {
  const received = quoteAmountOutDecimal(input.round.entryAmountOut);
  const neededIn = closeAmountInDecimal({
    round: input.round,
    reverseQuote: input.reverseQuote,
    closeGasRune: input.closeGasRune,
  });
  const closeIn = minDecimal(received, neededIn);
  const leftover = subDecimal(received, closeIn);
  if (cmpDecimal(leftover, "0") < 0) {
    return -10_000;
  }
  const clipUsd = clipUsdForDirection(
    input.round.round.direction,
    quoteAmountInDecimal(input.round.entryAmountIn),
    input.marks,
  );
  if (cmpDecimal(clipUsd, "0") <= 0) {
    return 0;
  }
  const leftoverUsd = leftoverValueUsd({
    round: input.round,
    leftoverDecimal: leftover,
    marks: input.marks,
  });
  const leftoverBps = bpsOf(leftoverUsd, clipUsd);
  if (input.round.round.direction === "xmr_to_rune") {
    const gasUsd = runeValueUsd(
      addDecimal(input.round.entryGasRune, input.closeGasRune),
      input.marks,
    );
    return leftoverBps - bpsOf(gasUsd, clipUsd);
  }
  return leftoverBps;
};

export const decideClose = (input: {
  readonly round: OpenRoundView;
  readonly reverseQuote: SwapQuote | null;
  readonly marks: Marks;
  readonly inventory: StrategyInventory;
  readonly config: BotConfig;
  readonly gasFeeRune: string;
  readonly halted: boolean;
}): CloseCheck => {
  if (input.halted) {
    return failed("halted");
  }
  if (input.reverseQuote === null) {
    return failed("missing_quote");
  }

  const direction = reverseDirection(input.round.round.direction);
  const targetBps = closeTargetBps(
    input.inventory.balances,
    input.marks,
    input.config,
  );
  const available = availableInputDecimal({
    balances: input.inventory.balances,
    direction,
    gasFeeRune: input.gasFeeRune,
    config: input.config,
    inventory: input.inventory,
  });
  const desiredIn = closeAmountInDecimal({
    round: input.round,
    reverseQuote: input.reverseQuote,
    closeGasRune: input.gasFeeRune,
  });
  const receivedNow = quoteAmountOutDecimal(input.round.entryAmountOut);
  const amountInDecimal = minDecimal(minDecimal(desiredIn, receivedNow), available);
  if (cmpDecimal(amountInDecimal, "0") <= 0) {
    return failed("inventory", targetBps);
  }

  const restoreOut = restoreSpentDecimal({
    round: input.round,
    closeGasRune: input.gasFeeRune,
  });
  const minOut = decimalToBaseUnitsCeil(restoreOut);
  const netBps = closeNetBps({
    round: input.round,
    reverseQuote: input.reverseQuote,
    closeGasRune: input.gasFeeRune,
    marks: input.marks,
  });
  const received = receivedNow;
  const canRestore =
    cmpDecimal(desiredIn, received) <= 0 &&
    cmpDecimal(amountInDecimal, desiredIn) >= 0;
  const amountIn = decimalToBaseUnitsCeil(amountInDecimal);
  const expectedRestoreOut = mulDecimal(
    received,
    reverseRateOutPerIn(input.reverseQuote),
  );
  const restores = cmpDecimal(expectedRestoreOut, restoreOut) >= 0;

  if (!canRestore || !restores || netBps < targetBps) {
    return {
      ok: false,
      reason: "close_target_missed",
      amountIn,
      amountInDecimal,
      minOut,
      netBps,
      targetBps,
    };
  }

  return {
    ok: true,
    reason: null,
    amountIn,
    amountInDecimal,
    minOut,
    netBps,
    targetBps,
  };
};
