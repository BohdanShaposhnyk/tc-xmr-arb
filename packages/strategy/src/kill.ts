import type { BagBalances, BotConfig } from "@xmr-bot/protocol";
import { breachesFloor, closedRoundLoss } from "./inventory.js";
import type { KillDecision, StrategyInventory } from "./types.js";

export const decideKill = (input: {
  readonly inventory: StrategyInventory;
  readonly config: BotConfig;
  readonly balances: BagBalances;
  readonly mismatch: boolean;
  readonly flattenWouldExceedCap: boolean;
  readonly closedRound: {
    readonly preRune: string;
    readonly preXmr: string;
    readonly postRune: string;
    readonly postXmr: string;
  } | null;
}): KillDecision => {
  if (input.mismatch) {
    return { kill: true, reason: "mismatch" };
  }
  if (breachesFloor(input.balances, input.inventory, input.config)) {
    return { kill: true, reason: "inventory_floor" };
  }
  if (input.flattenWouldExceedCap) {
    return { kill: true, reason: "flatten_loss" };
  }
  if (
    input.closedRound !== null &&
    closedRoundLoss({
      ...input.closedRound,
      flattenLossBps: input.config.flattenLossBps,
    })
  ) {
    return { kill: true, reason: "closed_round_loss" };
  }
  return { kill: false };
};

export const wouldBreachFloorAfterSwap = (input: {
  readonly nextBalances: BagBalances;
  readonly inventory: StrategyInventory;
  readonly config: BotConfig;
}): boolean => breachesFloor(input.nextBalances, input.inventory, input.config);
