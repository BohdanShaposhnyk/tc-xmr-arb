import type {
  Asset,
  BagBalances,
  BotConfig,
  Direction,
  EdgeSnapshot,
  HaltState,
  Marks,
  Round,
  SwapQuote,
} from "@xmr-bot/protocol";

export type PoolDepth = {
  readonly rune: string;
  readonly xmr: string;
};

export type StrategyMarket = {
  readonly marks: Marks;
  readonly quotes: {
    readonly runeToXmr: SwapQuote | null;
    readonly xmrToRune: SwapQuote | null;
  };
  readonly gasFeeRune: string;
  readonly halt: HaltState;
  readonly stale: boolean;
  readonly nowMs: number;
  readonly poolDepth: PoolDepth | null;
};

export type StrategyInventory = {
  readonly balances: BagBalances;
  readonly snapshotRune: string | null;
  readonly snapshotXmr: string | null;
};

export type OpenRoundView = {
  readonly round: Round;
  readonly entryAmountIn: string;
  readonly entryAmountOut: string;
  readonly entryGasRune: string;
};

export type SkipReason =
  | "halted"
  | "stale"
  | "missing_marks"
  | "missing_quote"
  | "round_open"
  | "no_round"
  | "edge_below_entry"
  | "clip_below_min"
  | "inventory"
  | "gas_reserve"
  | "inventory_floor"
  | "killed"
  | "close_target_missed"
  | "flatten_loss"
  | "flatten_not_due"
  | "timeout_waiting";

export type TradeIntent = {
  readonly kind: "entry" | "close" | "flatten";
  readonly direction: Direction;
  readonly fromAsset: Asset;
  readonly toAsset: Asset;
  readonly amountIn: string;
  readonly minOut: string;
  readonly quote: SwapQuote;
  readonly edge: EdgeSnapshot | null;
};

export type StrategyDecision =
  | { readonly action: "hold"; readonly reason: SkipReason }
  | { readonly action: "trade"; readonly intent: TradeIntent }
  | {
      readonly action: "kill";
      readonly reason: SkipReason;
      readonly flattenSkipped: boolean;
    };

export type KillReason =
  | "closed_round_loss"
  | "flatten_loss"
  | "inventory_floor"
  | "mismatch";

export type KillDecision =
  | { readonly kill: false }
  | { readonly kill: true; readonly reason: KillReason };

export type SizeResult =
  | {
      readonly ok: true;
      readonly amountIn: string;
      readonly amountInDecimal: string;
      readonly clipUsd: string;
    }
  | { readonly ok: false; readonly reason: SkipReason };

export type CloseBand = "balanced" | "moderate" | "heavy";

export type StrategyConfig = BotConfig;
