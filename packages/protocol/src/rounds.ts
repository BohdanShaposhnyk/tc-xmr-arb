import { z } from "zod";
import {
  AssetSchema,
  BaseUnitStringSchema,
  BpsSchema,
  DecimalStringSchema,
  DirectionSchema,
  ModeSchema,
  UnixMsSchema,
} from "./ids.js";

export const RoundStatusSchema = z.enum([
  "open",
  "closed",
  "flattened",
  "aborted",
]);
export type RoundStatus = z.infer<typeof RoundStatusSchema>;

export const FillKindSchema = z.enum([
  "entry",
  "close",
  "flatten",
  "manual",
  "refund",
]);
export type FillKind = z.infer<typeof FillKindSchema>;

export const FillStatusSchema = z.enum([
  "pending",
  "filled",
  "refunded",
  "failed",
]);
export type FillStatus = z.infer<typeof FillStatusSchema>;

export const FillSchema = z.object({
  id: z.string().min(1),
  roundId: z.string().nullable(),
  mode: ModeSchema,
  kind: FillKindSchema,
  fromAsset: AssetSchema,
  toAsset: AssetSchema,
  amountIn: BaseUnitStringSchema,
  amountOut: BaseUnitStringSchema.nullable(),
  minOut: BaseUnitStringSchema,
  quoteHeight: z.number().int().nullable(),
  txHash: z.string().nullable(),
  status: FillStatusSchema,
  createdAtMs: UnixMsSchema,
  settledAtMs: UnixMsSchema.nullable(),
});
export type Fill = z.infer<typeof FillSchema>;

export const RoundSchema = z.object({
  id: z.string().min(1),
  mode: ModeSchema,
  status: RoundStatusSchema,
  direction: DirectionSchema,
  openedAtMs: UnixMsSchema,
  closedAtMs: UnixMsSchema.nullable(),
  timeoutAtMs: UnixMsSchema,
  preRune: DecimalStringSchema,
  preXmr: DecimalStringSchema,
  postRune: DecimalStringSchema.nullable(),
  postXmr: DecimalStringSchema.nullable(),
  clipInAmount: BaseUnitStringSchema,
  clipInAsset: AssetSchema,
  entryEdgeBps: BpsSchema.nullable(),
  closeReason: z.string().nullable(),
});
export type Round = z.infer<typeof RoundSchema>;
