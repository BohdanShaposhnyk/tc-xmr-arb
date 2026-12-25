import { z } from "zod";

export const ModeSchema = z.enum(["paper", "live"]);
export type Mode = z.infer<typeof ModeSchema>;

export const AssetSchema = z.enum(["THOR.RUNE", "XMR-XMR"]);
export type Asset = z.infer<typeof AssetSchema>;

export const DirectionSchema = z.enum(["rune_to_xmr", "xmr_to_rune"]);
export type Direction = z.infer<typeof DirectionSchema>;

export const NetworkSchema = z.enum(["mainnet", "stagenet"]);
export type Network = z.infer<typeof NetworkSchema>;

export const DecimalStringSchema = z
  .string()
  .regex(/^-?\d+(\.\d+)?$/, "expected a decimal string");
export type DecimalString = z.infer<typeof DecimalStringSchema>;

export const BaseUnitStringSchema = z
  .string()
  .regex(/^\d+$/, "expected a base-unit integer string");
export type BaseUnitString = z.infer<typeof BaseUnitStringSchema>;

export const BpsSchema = z.number().int();
export type Bps = z.infer<typeof BpsSchema>;

export const UnixMsSchema = z.number().int().nonnegative();
export type UnixMs = z.infer<typeof UnixMsSchema>;

export const BlockHeightSchema = z.number().int().nonnegative();
export type BlockHeight = z.infer<typeof BlockHeightSchema>;
