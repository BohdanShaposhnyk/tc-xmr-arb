import { z } from "zod";

export const ThorchainErrorBodySchema = z.object({
  code: z.number(),
  message: z.string(),
});

export const NetworkSchema = z.object({
  native_tx_fee_rune: z.string().regex(/^\d+$/),
  native_outbound_fee_rune: z.string().regex(/^\d+$/).optional(),
  xmr_active_vault_ready: z.boolean().optional(),
  block_time_ms: z.string().optional(),
});
export type ThorchainNetwork = z.infer<typeof NetworkSchema>;

export const PoolSchema = z.object({
  asset: z.string().min(1),
  status: z.string().min(1),
  balance_asset: z.string().regex(/^\d+$/),
  balance_rune: z.string().regex(/^\d+$/),
  trading_halted: z.boolean().optional().default(false),
});
export type ThorchainPool = z.infer<typeof PoolSchema>;

export const LastBlockEntrySchema = z.object({
  chain: z.string().min(1),
  last_observed_in: z.number().int().nonnegative(),
  last_signed_out: z.number().int().nonnegative(),
  thorchain: z.number().int().nonnegative(),
});
export const LastBlockResponseSchema = z.array(LastBlockEntrySchema);
export type LastBlockEntry = z.infer<typeof LastBlockEntrySchema>;

export const MimirValueSchema = z.union([z.number(), z.string()]);
export const MimirSchema = z.record(z.string(), MimirValueSchema);
export type ThorchainMimir = Record<string, number>;

export const QuoteFeesSchema = z.object({
  asset: z.string().min(1),
  affiliate: z.string().optional(),
  outbound: z.string().optional(),
  liquidity: z.string().regex(/^\d+$/),
  total: z.string().regex(/^\d+$/),
  slippage_bps: z.number().int(),
  total_bps: z.number().int(),
});

export const QuoteSwapResponseSchema = z.object({
  expected_amount_out: z.string().regex(/^\d+$/),
  fees: QuoteFeesSchema,
  expiry: z.number().int().nonnegative(),
  memo: z.string().optional(),
  recommended_min_amount_in: z.string().optional(),
  streaming_swap_blocks: z.number().int().optional(),
  max_streaming_quantity: z.number().int().optional(),
  notes: z.string().optional(),
  warning: z.string().optional(),
});
export type QuoteSwapResponse = z.infer<typeof QuoteSwapResponseSchema>;

export const BankBalanceSchema = z.object({
  denom: z.string().min(1),
  amount: z.string().regex(/^\d+$/),
});

export const CosmosBalancesSchema = z.object({
  balances: z.array(BankBalanceSchema),
});

export const ThorchainBankBalancesSchema = z.object({
  result: z.array(BankBalanceSchema),
});

export const InboundAddressSchema = z.object({
  chain: z.string().min(1),
  halted: z.boolean(),
  global_trading_paused: z.boolean().optional(),
  chain_trading_paused: z.boolean().optional(),
});
export const InboundAddressesSchema = z.array(InboundAddressSchema);
export type InboundAddress = z.infer<typeof InboundAddressSchema>;
