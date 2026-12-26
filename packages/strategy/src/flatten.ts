import type { BotConfig, Direction, Marks, SwapQuote } from "@xmr-bot/protocol";
import {
  bpsOf,
  cmpDecimal,
  decimalToBaseUnitsCeil,
  decimalToBaseUnitsFloor,
  divDecimal,
  minDecimal,
  mulDecimal,
  numberToDecimal,
  subDecimal,
} from "./amount.js";
import { availableInputDecimal } from "./inventory.js";
import { quoteMeetsMinOut } from "./min-out.js";
import type { SkipReason, StrategyInventory } from "./types.js";
import {
  bookValueUsd,
  clipUsdForDirection,
  quoteAmountInDecimal,
  quoteAmountOutDecimal,
  runeValueUsd,
  usdToRune,
  usdToXmr,
  xmrValueUsd,
} from "./value.js";

export type FlattenCheck = {
  readonly ok: boolean;
  readonly reason: SkipReason | null;
  readonly direction: Direction | null;
  readonly amountIn: string;
  readonly minOut: string;
  readonly lossBps: number;
  readonly exceedsCap: boolean;
};

const failed = (
  reason: SkipReason,
  extras?: Partial<FlattenCheck>,
): FlattenCheck => ({
  ok: false,
  reason,
  direction: extras?.direction ?? null,
  amountIn: extras?.amountIn ?? "0",
  minOut: extras?.minOut ?? "0",
  lossBps: extras?.lossBps ?? 0,
  exceedsCap: extras?.exceedsCap ?? false,
});

export const flattenDirection = (
  balances: { readonly rune: string; readonly xmr: string },
  marks: Marks,
): Direction | null => {
  const runeUsd = runeValueUsd(balances.rune, marks);
  const xmrUsd = xmrValueUsd(balances.xmr, marks);
  if (cmpDecimal(xmrUsd, runeUsd) > 0) {
    return "xmr_to_rune";
  }
  if (cmpDecimal(runeUsd, xmrUsd) > 0) {
    return "rune_to_xmr";
  }
  return null;
};

export const flattenAmountDecimal = (input: {
  readonly balances: { readonly rune: string; readonly xmr: string };
  readonly marks: Marks;
  readonly direction: Direction;
}): string => {
  const total = bookValueUsd(input.balances, input.marks);
  const half = divDecimal(total, "2");
  if (input.direction === "xmr_to_rune") {
    const excessUsd = subDecimal(
      xmrValueUsd(input.balances.xmr, input.marks),
      half,
    );
    return cmpDecimal(excessUsd, "0") > 0
      ? usdToXmr(excessUsd, input.marks)
      : "0";
  }
  const excessUsd = subDecimal(
    runeValueUsd(input.balances.rune, input.marks),
    half,
  );
  return cmpDecimal(excessUsd, "0") > 0
    ? usdToRune(excessUsd, input.marks)
    : "0";
};

export const flattenLossBps = (input: {
  readonly quote: SwapQuote;
  readonly marks: Marks;
  readonly gasFeeRune: string;
}): number => {
  const direction =
    input.quote.fromAsset === "THOR.RUNE" ? "rune_to_xmr" : "xmr_to_rune";
  const amountIn = quoteAmountInDecimal(input.quote.amountIn);
  const expectedOut = quoteAmountOutDecimal(input.quote.expectedOut);
  const clipUsd = clipUsdForDirection(direction, amountIn, input.marks);
  if (cmpDecimal(clipUsd, "0") <= 0) {
    return 10_000;
  }
  const outUsd =
    direction === "rune_to_xmr"
      ? xmrValueUsd(expectedOut, input.marks)
      : runeValueUsd(expectedOut, input.marks);
  const gasUsd = runeValueUsd(input.gasFeeRune, input.marks);
  const netUsd = subDecimal(outUsd, gasUsd);
  if (cmpDecimal(netUsd, clipUsd) >= 0) {
    return 0;
  }
  return bpsOf(subDecimal(clipUsd, netUsd), clipUsd);
};

export const minOutForFlatten = (input: {
  readonly quote: SwapQuote;
  readonly marks: Marks;
  readonly gasFeeRune: string;
  readonly flattenLossBps: number;
}): string => {
  const direction =
    input.quote.fromAsset === "THOR.RUNE" ? "rune_to_xmr" : "xmr_to_rune";
  const amountIn = quoteAmountInDecimal(input.quote.amountIn);
  const clipUsd = clipUsdForDirection(direction, amountIn, input.marks);
  const gasUsd = runeValueUsd(input.gasFeeRune, input.marks);
  const maxLossUsd = mulDecimal(
    clipUsd,
    divDecimal(numberToDecimal(input.flattenLossBps), "10000"),
  );
  const minOutUsd = subDecimal(subDecimal(clipUsd, maxLossUsd), gasUsd);
  const safeUsd = cmpDecimal(minOutUsd, "0") > 0 ? minOutUsd : "0";
  const minOutDecimal =
    direction === "rune_to_xmr"
      ? usdToXmr(safeUsd, input.marks)
      : usdToRune(safeUsd, input.marks);
  const minOut = decimalToBaseUnitsCeil(minOutDecimal);
  return minOut === "0" ? "1" : minOut;
};

export const decideFlatten = (input: {
  readonly quote: SwapQuote | null;
  readonly marks: Marks;
  readonly inventory: StrategyInventory;
  readonly config: BotConfig;
  readonly gasFeeRune: string;
  readonly halted: boolean;
  readonly timedOut: boolean;
}): FlattenCheck => {
  if (!input.timedOut) {
    return failed("flatten_not_due");
  }
  if (input.halted) {
    return failed("halted");
  }
  const direction = flattenDirection(input.inventory.balances, input.marks);
  if (direction === null) {
    return failed("inventory");
  }
  if (input.quote === null) {
    return failed("missing_quote", { direction });
  }

  const desired = flattenAmountDecimal({
    balances: input.inventory.balances,
    marks: input.marks,
    direction,
  });
  const available = availableInputDecimal({
    balances: input.inventory.balances,
    direction,
    gasFeeRune: input.gasFeeRune,
    config: input.config,
    inventory: input.inventory,
  });
  const amountInDecimal = minDecimal(
    desired,
    minDecimal(available, quoteAmountInDecimal(input.quote.amountIn)),
  );
  if (cmpDecimal(amountInDecimal, "0") <= 0) {
    return failed("inventory", { direction });
  }

  const lossBps = flattenLossBps({
    quote: input.quote,
    marks: input.marks,
    gasFeeRune: input.gasFeeRune,
  });
  const minOut = minOutForFlatten({
    quote: input.quote,
    marks: input.marks,
    gasFeeRune: input.gasFeeRune,
    flattenLossBps: input.config.flattenLossBps,
  });
  const amountIn = decimalToBaseUnitsFloor(amountInDecimal);

  if (lossBps > input.config.flattenLossBps || !quoteMeetsMinOut(input.quote, minOut)) {
    return {
      ok: false,
      reason: "flatten_loss",
      direction,
      amountIn,
      minOut,
      lossBps,
      exceedsCap: true,
    };
  }

  return {
    ok: true,
    reason: null,
    direction,
    amountIn,
    minOut,
    lossBps,
    exceedsCap: false,
  };
};
