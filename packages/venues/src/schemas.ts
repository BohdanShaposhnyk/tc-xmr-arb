import { z } from "zod";

export const PremiumIndexSchema = z.object({
  symbol: z.string().min(1),
  indexPrice: z.string().regex(/^\d+(\.\d+)?$/),
  time: z.number().int().nonnegative().optional(),
});
export type PremiumIndex = z.infer<typeof PremiumIndexSchema>;

export const TickerPriceSchema = z.object({
  symbol: z.string().min(1),
  price: z.string().regex(/^\d+(\.\d+)?$/),
});
export type TickerPrice = z.infer<typeof TickerPriceSchema>;
