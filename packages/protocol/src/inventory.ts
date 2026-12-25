import { z } from "zod";
import { DecimalStringSchema, ModeSchema, UnixMsSchema } from "./ids.js";

export const BagBalancesSchema = z.object({
  rune: DecimalStringSchema,
  xmr: DecimalStringSchema,
});
export type BagBalances = z.infer<typeof BagBalancesSchema>;

export const InventorySnapshotSchema = z.object({
  mode: ModeSchema,
  balances: BagBalancesSchema,
  runeValueUsd: DecimalStringSchema,
  xmrValueUsd: DecimalStringSchema,
  skewPoints: z.number(),
  publicAddress: z.string().nullable(),
  snapshotRune: DecimalStringSchema.nullable(),
  snapshotXmr: DecimalStringSchema.nullable(),
  sessionPnlRune: DecimalStringSchema.nullable(),
  sessionPnlXmr: DecimalStringSchema.nullable(),
  updatedAtMs: UnixMsSchema,
});
export type InventorySnapshot = z.infer<typeof InventorySnapshotSchema>;

export const SnapshotKindSchema = z.enum([
  "arm",
  "topup",
  "withdrawal",
  "resnapshot",
]);
export type SnapshotKind = z.infer<typeof SnapshotKindSchema>;
