import type { BagBalances, Direction, Marks } from "@xmr-bot/protocol";
import {
  addDecimal,
  baseUnitsToDecimal,
  cmpDecimal,
  divDecimal,
  mulDecimal,
} from "./amount.js";

export const fairRunePerXmr = (marks: Marks): string =>
  marks.fairRunePerXmr !== ""
    ? marks.fairRunePerXmr
    : divDecimal(marks.xmrIndexUsd, marks.runeLastUsd);

export const runeValueUsd = (rune: string, marks: Marks): string =>
  mulDecimal(rune, marks.runeLastUsd);

export const xmrValueUsd = (xmr: string, marks: Marks): string =>
  mulDecimal(xmr, marks.xmrIndexUsd);

export const bookValueUsd = (balances: BagBalances, marks: Marks): string =>
  addDecimal(
    runeValueUsd(balances.rune, marks),
    xmrValueUsd(balances.xmr, marks),
  );

export const clipUsdForDirection = (
  direction: Direction,
  amountInDecimal: string,
  marks: Marks,
): string =>
  direction === "rune_to_xmr"
    ? runeValueUsd(amountInDecimal, marks)
    : xmrValueUsd(amountInDecimal, marks);

export const fairOutputDecimal = (
  direction: Direction,
  amountInDecimal: string,
  marks: Marks,
): string => {
  const fair = fairRunePerXmr(marks);
  return direction === "rune_to_xmr"
    ? divDecimal(amountInDecimal, fair)
    : mulDecimal(amountInDecimal, fair);
};

export const quoteAmountInDecimal = (amountInBase: string): string =>
  baseUnitsToDecimal(amountInBase);

export const quoteAmountOutDecimal = (amountOutBase: string): string =>
  baseUnitsToDecimal(amountOutBase);

export const usdToRune = (usd: string, marks: Marks): string =>
  divDecimal(usd, marks.runeLastUsd);

export const usdToXmr = (usd: string, marks: Marks): string =>
  divDecimal(usd, marks.xmrIndexUsd);

export const hasMarks = (marks: Marks | null): marks is Marks =>
  marks !== null &&
  cmpDecimal(marks.xmrIndexUsd, "0") > 0 &&
  cmpDecimal(marks.runeLastUsd, "0") > 0;
