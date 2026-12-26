import {
  defaultBotConfig,
  type BotConfig,
  type Marks,
  type Round,
  type SwapQuote,
} from "@xmr-bot/protocol";
import {
  applyBpsCeil,
  decimalToBaseUnitsCeil,
  decimalToBaseUnitsFloor,
  divDecimal,
  mulDecimal,
} from "./amount.js";
import type { OpenRoundView, StrategyInventory, StrategyMarket } from "./types.js";

export const marks: Marks = {
  xmrIndexUsd: "400",
  runeLastUsd: "0.5",
  fairRunePerXmr: "800",
  xmrQuotedAtMs: 1_000,
  runeQuotedAtMs: 1_000,
};

export const config: BotConfig = { ...defaultBotConfig };

export const inventory: StrategyInventory = {
  balances: { rune: "1000", xmr: "1.25" },
  snapshotRune: "1000",
  snapshotXmr: "1.25",
};

export const gasFeeRune = "0.02";

export const quoteAtEdge = (input: {
  readonly direction: "rune_to_xmr" | "xmr_to_rune";
  readonly amountInDecimal: string;
  readonly executableBps: number;
  readonly slipBps?: number;
  readonly feeBps?: number;
}): SwapQuote => {
  const fromAsset = input.direction === "rune_to_xmr" ? "THOR.RUNE" : "XMR-XMR";
  const toAsset = input.direction === "rune_to_xmr" ? "XMR-XMR" : "THOR.RUNE";
  const fairOut =
    input.direction === "rune_to_xmr"
      ? divDecimal(input.amountInDecimal, marks.fairRunePerXmr)
      : mulDecimal(input.amountInDecimal, marks.fairRunePerXmr);
  const expectedOut = applyBpsCeil(fairOut, input.executableBps);
  const feeBps = input.feeBps ?? 10;
  const feeAmount = decimalToBaseUnitsFloor(
    mulDecimal(expectedOut, divDecimal(String(feeBps), "10000")),
  );
  return {
    fromAsset,
    toAsset,
    amountIn: decimalToBaseUnitsFloor(input.amountInDecimal),
    expectedOut: decimalToBaseUnitsCeil(expectedOut),
    slipBps: input.slipBps ?? 8,
    feeAmount,
    feeAsset: toAsset,
    recommendedMinOut: decimalToBaseUnitsCeil(expectedOut),
    height: 100,
    streamingInterval: 1,
    streamingQuantity: 1,
    quotedAtMs: 1_000,
  };
};

export const market = (
  quotes: StrategyMarket["quotes"],
  extras?: Partial<StrategyMarket>,
): StrategyMarket => ({
  marks,
  quotes,
  gasFeeRune,
  halt: { halted: false, reasons: [] },
  stale: false,
  nowMs: 2_000,
  poolDepth: null,
  ...extras,
});

export const openRound = (input: {
  readonly direction: "rune_to_xmr" | "xmr_to_rune";
  readonly entryAmountIn: string;
  readonly entryAmountOut: string;
  readonly timeoutAtMs?: number;
}): OpenRoundView => {
  const round: Round = {
    id: "round-1",
    mode: "paper",
    status: "open",
    direction: input.direction,
    openedAtMs: 1_000,
    closedAtMs: null,
    timeoutAtMs: input.timeoutAtMs ?? 1_000 + config.timeoutMs,
    preRune: "1000",
    preXmr: "1.25",
    postRune: null,
    postXmr: null,
    clipInAmount: input.entryAmountIn,
    clipInAsset: input.direction === "rune_to_xmr" ? "THOR.RUNE" : "XMR-XMR",
    entryEdgeBps: 60,
    closeReason: null,
  };
  return {
    round,
    entryAmountIn: input.entryAmountIn,
    entryAmountOut: input.entryAmountOut,
    entryGasRune: gasFeeRune,
  };
};
