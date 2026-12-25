import { z } from "zod";
import { BotConfigSchema } from "./config.js";
import { BotEventSchema } from "./events.js";
import { InventorySnapshotSchema } from "./inventory.js";
import { ModeSchema, NetworkSchema, UnixMsSchema } from "./ids.js";
import { EdgeSnapshotSchema, MarksSchema, SwapQuoteSchema } from "./quotes.js";
import { RoundSchema } from "./rounds.js";

export const PauseReasonSchema = z.enum([
  "manual_stop",
  "kill",
  "mismatch",
  "refund_pause",
  "stuck_swap",
  "halt",
  "flatten_loss",
]);
export type PauseReason = z.infer<typeof PauseReasonSchema>;

export const HaltStateSchema = z.object({
  halted: z.boolean(),
  reasons: z.array(z.string()),
});
export type HaltState = z.infer<typeof HaltStateSchema>;

export const BotStatusSchema = z.object({
  running: z.boolean(),
  mode: ModeSchema,
  liveArmed: z.boolean(),
  paused: z.boolean(),
  pauseReason: PauseReasonSchema.nullable(),
  network: NetworkSchema,
  publicAddress: z.string().nullable(),
  halt: HaltStateSchema,
  openRound: RoundSchema.nullable(),
  inFlightSwap: z.boolean(),
  cleanLiveRoundTrip: z.boolean(),
  lastBlockHeight: z.number().int().nullable(),
  updatedAtMs: UnixMsSchema,
});
export type BotStatus = z.infer<typeof BotStatusSchema>;

export const HealthResponseSchema = z.object({
  ok: z.literal(true),
  service: z.literal("xmr-bot-api"),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const MonitorResponseSchema = z.object({
  status: BotStatusSchema,
  inventory: InventorySnapshotSchema,
  marks: MarksSchema.nullable(),
  quotes: z.object({
    runeToXmr: SwapQuoteSchema.nullable(),
    xmrToRune: SwapQuoteSchema.nullable(),
  }),
  edge: z.object({
    runeToXmr: EdgeSnapshotSchema.nullable(),
    xmrToRune: EdgeSnapshotSchema.nullable(),
  }),
  config: BotConfigSchema,
  events: z.array(BotEventSchema),
});
export type MonitorResponse = z.infer<typeof MonitorResponseSchema>;
