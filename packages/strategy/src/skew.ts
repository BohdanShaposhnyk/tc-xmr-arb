import type { BagBalances, BotConfig, Marks } from "@xmr-bot/protocol";
import { bpsOf, cmpDecimal, divDecimal, mulDecimal, subDecimal } from "./amount.js";
import type { CloseBand } from "./types.js";
import { bookValueUsd, xmrValueUsd } from "./value.js";

export const skewPoints = (balances: BagBalances, marks: Marks): number => {
  const total = bookValueUsd(balances, marks);
  if (cmpDecimal(total, "0") <= 0) {
    return 0;
  }
  const xmrSharePct = mulDecimal(
    divDecimal(xmrValueUsd(balances.xmr, marks), total),
    "100",
  );
  const skew = subDecimal(xmrSharePct, "50");
  return Number(skew);
};

export const absSkewPoints = (balances: BagBalances, marks: Marks): number =>
  Math.abs(skewPoints(balances, marks));

export const closeBand = (
  balances: BagBalances,
  marks: Marks,
  config: BotConfig,
): CloseBand => {
  const skew = absSkewPoints(balances, marks);
  if (skew <= config.balancedSkewPoints) {
    return "balanced";
  }
  if (skew <= config.moderateSkewPoints) {
    return "moderate";
  }
  return "heavy";
};

export const closeTargetBps = (
  balances: BagBalances,
  marks: Marks,
  config: BotConfig,
): number => {
  const band = closeBand(balances, marks, config);
  if (band === "balanced") {
    return config.balancedCloseBps;
  }
  if (band === "moderate") {
    return config.moderateCloseBps;
  }
  return 0;
};

export const shareBps = (balances: BagBalances, marks: Marks): number => {
  const total = bookValueUsd(balances, marks);
  return bpsOf(xmrValueUsd(balances.xmr, marks), total);
};
