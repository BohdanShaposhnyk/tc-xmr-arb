import { z } from "zod";
import { BpsSchema, DecimalStringSchema } from "./ids.js";

export const BotConfigSchema = z.object({
  entryEdgeBps: BpsSchema.min(1),
  balancedSkewPoints: z.number().positive(),
  moderateSkewPoints: z.number().positive(),
  balancedCloseBps: BpsSchema.min(0),
  moderateCloseBps: BpsSchema.min(0),
  heavyCloseScratch: z.literal(true),
  minClipUsd: z.number().positive(),
  liveCapUsd: z.number().positive(),
  timeoutMs: z.number().int().positive(),
  flattenLossBps: BpsSchema.min(20).max(30),
  inventoryFloorPct: z.number().positive().max(100),
  gasReserveRune: DecimalStringSchema,
  staleMarkMs: z.number().int().positive(),
  refundPauseCount: z.number().int().positive(),
  stuckSwapBlocks: z.number().int().positive(),
  paperStartingBookUsd: z.number().positive(),
  gapTakeMinPct: z.number().positive().max(100),
  gapTakeMaxPct: z.number().positive().max(100),
});
export type BotConfig = z.infer<typeof BotConfigSchema>;

export const defaultBotConfig: BotConfig = {
  entryEdgeBps: 50,
  balancedSkewPoints: 10,
  moderateSkewPoints: 25,
  balancedCloseBps: 40,
  moderateCloseBps: 15,
  heavyCloseScratch: true,
  minClipUsd: 30,
  liveCapUsd: 100,
  timeoutMs: 2 * 60 * 60 * 1000,
  flattenLossBps: 25,
  inventoryFloorPct: 15,
  gasReserveRune: "1",
  staleMarkMs: 10_000,
  refundPauseCount: 3,
  stuckSwapBlocks: 20,
  paperStartingBookUsd: 1000,
  gapTakeMinPct: 40,
  gapTakeMaxPct: 50,
};

export const BotConfigPatchSchema = BotConfigSchema.partial();
export type BotConfigPatch = z.infer<typeof BotConfigPatchSchema>;
