import { z } from "zod";
import {
  AssetSchema,
  BaseUnitStringSchema,
  BlockHeightSchema,
  BpsSchema,
  DecimalStringSchema,
  UnixMsSchema,
} from "./ids.js";

export const SwapQuoteSchema = z.object({
  fromAsset: AssetSchema,
  toAsset: AssetSchema,
  amountIn: BaseUnitStringSchema,
  expectedOut: BaseUnitStringSchema,
  slipBps: BpsSchema,
  feeAmount: BaseUnitStringSchema,
  feeAsset: AssetSchema,
  recommendedMinOut: BaseUnitStringSchema,
  height: BlockHeightSchema,
  streamingInterval: z.literal(1),
  streamingQuantity: z.literal(1),
  quotedAtMs: UnixMsSchema,
});
export type SwapQuote = z.infer<typeof SwapQuoteSchema>;

export const MarksSchema = z.object({
  xmrIndexUsd: DecimalStringSchema,
  runeLastUsd: DecimalStringSchema,
  fairRunePerXmr: DecimalStringSchema,
  xmrQuotedAtMs: UnixMsSchema,
  runeQuotedAtMs: UnixMsSchema,
});
export type Marks = z.infer<typeof MarksSchema>;

export const EdgeSnapshotSchema = z.object({
  direction: z.enum(["rune_to_xmr", "xmr_to_rune"]),
  grossBps: BpsSchema,
  netBps: BpsSchema,
  feeBps: BpsSchema,
  slipBps: BpsSchema,
  gasBps: BpsSchema,
  stale: z.boolean(),
});
export type EdgeSnapshot = z.infer<typeof EdgeSnapshotSchema>;
