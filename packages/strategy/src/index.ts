export const STRATEGY_PACKAGE = "@xmr-bot/strategy" as const;

export {
  TOKEN_DECIMALS,
  addDecimal,
  baseUnitsToDecimal,
  cmpDecimal,
  decimalToBaseUnitsCeil,
  decimalToBaseUnitsFloor,
  divDecimal,
  mulDecimal,
  subDecimal,
} from "./amount.js";
export {
  RUNE_ASSET,
  XMR_ASSET,
  assetsFromDirection,
  directionFromAssets,
  quoteForDirection,
  reverseDirection,
} from "./assets.js";
export { closeBand, closeTargetBps, skewPoints } from "./skew.js";
export { computeEdge, edgeMeets } from "./edge.js";
export { minOutForFairEdge, minOutForRoundTrip, quoteMeetsMinOut } from "./min-out.js";
export { computeClipSize, quoteExceedsClipLimits } from "./size.js";
export { decideEntry, pickEntryDirection } from "./entry.js";
export { closeNetBps, decideClose } from "./close.js";
export type { CloseCheck } from "./close.js";
export { decideFlatten, flattenLossBps } from "./flatten.js";
export type { FlattenCheck } from "./flatten.js";
export { decideKill } from "./kill.js";
export { decide } from "./decide.js";
export type { EntryDecision, EntryInput } from "./entry.js";
export {
  applySwapBalances,
  availableInputDecimal,
  breachesFloor,
  closedRoundLoss,
} from "./inventory.js";
export type {
  CloseBand,
  KillDecision,
  OpenRoundView,
  PoolDepth,
  SizeResult,
  SkipReason,
  StrategyDecision,
  StrategyInventory,
  StrategyMarket,
  TradeIntent,
} from "./types.js";
