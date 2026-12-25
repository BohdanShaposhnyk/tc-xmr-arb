import { z } from "zod";
import { BotConfigPatchSchema, BotConfigSchema } from "./config.js";
import { DecimalStringSchema, ModeSchema } from "./ids.js";
import { AssetSchema, BaseUnitStringSchema } from "./ids.js";

export const AuthHeaderSchema = z.object({
  authorization: z.string().regex(/^Bearer\s+\S+$/),
});

export const StartStopResponseSchema = z.object({
  running: z.boolean(),
});

export const ModeChangeRequestSchema = z.object({
  mode: ModeSchema,
});

export const CapChangeRequestSchema = z.object({
  liveCapUsd: z.number().min(30),
});

export const TimeoutChangeRequestSchema = z.object({
  timeoutMs: z.number().int().positive(),
});

export const ConfirmBalanceChangeRequestSchema = z.object({
  kind: z.enum(["topup", "withdrawal"]),
});

export const ManualSwapRequestSchema = z.object({
  fromAsset: AssetSchema,
  amountIn: BaseUnitStringSchema,
});

export const ConfigUpdateRequestSchema = BotConfigPatchSchema;
export const ConfigResponseSchema = BotConfigSchema;

export const ArmLiveRequestSchema = z.object({
  confirm: z.literal(true),
});

export const PublicWalletSchema = z.object({
  address: z.string().nullable(),
  rune: DecimalStringSchema.nullable(),
  xmr: DecimalStringSchema.nullable(),
});
export type PublicWallet = z.infer<typeof PublicWalletSchema>;
