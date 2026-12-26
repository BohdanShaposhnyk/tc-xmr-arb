import type { BagBalances, BotConfig, Direction } from "@xmr-bot/protocol";
import {
  addDecimal,
  cmpDecimal,
  mulDecimal,
  numberToDecimal,
  pctOf,
  subDecimal,
} from "./amount.js";
import { RUNE_ASSET } from "./assets.js";
import type { StrategyInventory } from "./types.js";

export const floorAmount = (
  starting: string,
  inventoryFloorPct: number,
): string => pctOf(starting, inventoryFloorPct);

export const minRuneBalance = (
  snapshotRune: string,
  config: BotConfig,
): string =>
  addDecimal(
    floorAmount(snapshotRune, config.inventoryFloorPct),
    config.gasReserveRune,
  );

export const minXmrBalance = (
  snapshotXmr: string,
  config: BotConfig,
): string => floorAmount(snapshotXmr, config.inventoryFloorPct);

export const snapshotOrCurrent = (
  inventory: StrategyInventory,
): { readonly rune: string; readonly xmr: string } => ({
  rune: inventory.snapshotRune ?? inventory.balances.rune,
  xmr: inventory.snapshotXmr ?? inventory.balances.xmr,
});

export const breachesFloor = (
  balances: BagBalances,
  inventory: StrategyInventory,
  config: BotConfig,
): boolean => {
  const snapshot = snapshotOrCurrent(inventory);
  return (
    cmpDecimal(balances.rune, minRuneBalance(snapshot.rune, config)) < 0 ||
    cmpDecimal(balances.xmr, minXmrBalance(snapshot.xmr, config)) < 0
  );
};

export const applySwapBalances = (input: {
  readonly balances: BagBalances;
  readonly direction: Direction;
  readonly amountInDecimal: string;
  readonly amountOutDecimal: string;
  readonly gasFeeRune: string;
}): BagBalances => {
  if (input.direction === "rune_to_xmr") {
    return {
      rune: subDecimal(
        subDecimal(input.balances.rune, input.amountInDecimal),
        input.gasFeeRune,
      ),
      xmr: addDecimal(input.balances.xmr, input.amountOutDecimal),
    };
  }
  return {
    rune: subDecimal(
      addDecimal(input.balances.rune, input.amountOutDecimal),
      input.gasFeeRune,
    ),
    xmr: subDecimal(input.balances.xmr, input.amountInDecimal),
  };
};

export const availableInputDecimal = (input: {
  readonly balances: BagBalances;
  readonly direction: Direction;
  readonly gasFeeRune: string;
  readonly config: BotConfig;
  readonly inventory: StrategyInventory;
}): string => {
  const snapshot = snapshotOrCurrent(input.inventory);
  if (input.direction === "rune_to_xmr") {
    const reserved = addDecimal(
      minRuneBalance(snapshot.rune, input.config),
      input.gasFeeRune,
    );
    const free = subDecimal(input.balances.rune, reserved);
    return cmpDecimal(free, "0") > 0 ? free : "0";
  }
  const xmrFloor = minXmrBalance(snapshot.xmr, input.config);
  const freeXmr = subDecimal(input.balances.xmr, xmrFloor);
  if (cmpDecimal(input.balances.rune, input.gasFeeRune) < 0) {
    return "0";
  }
  return cmpDecimal(freeXmr, "0") > 0 ? freeXmr : "0";
};

export const closedRoundLoss = (input: {
  readonly preRune: string;
  readonly preXmr: string;
  readonly postRune: string;
  readonly postXmr: string;
  readonly flattenLossBps: number;
}): boolean => {
  const keep = subDecimal(
    "1",
    mulDecimal(numberToDecimal(input.flattenLossBps), "0.0001"),
  );
  const minRune = mulDecimal(input.preRune, keep);
  const minXmr = mulDecimal(input.preXmr, keep);
  return (
    cmpDecimal(input.postRune, minRune) < 0 ||
    cmpDecimal(input.postXmr, minXmr) < 0
  );
};

export const spendsRune = (fromAsset: string): boolean =>
  fromAsset === RUNE_ASSET;
