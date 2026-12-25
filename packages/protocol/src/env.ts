import { z } from "zod";
import { NetworkSchema } from "./ids.js";

export const EnvSchema = z.object({
  THOR_MNEMONIC: z.string().optional().default(""),
  API_BEARER_KEY: z.string().min(1),
  THORNODE_URL: z.string().url(),
  THORNODE_CLIENT_ID: z.string().optional().default(""),
  THORCHAIN_NETWORK: NetworkSchema.default("mainnet"),
  THORCHAIN_CHAIN_ID: z.string().min(1).default("thorchain-1"),
  THORCHAIN_RPC_URL: z.string().url(),
  API_HOST: z.string().min(1).default("127.0.0.1"),
  API_PORT: z.coerce.number().int().positive().default(8787),
  SQLITE_PATH: z.string().min(1).default("./data/bot.sqlite"),
  BINANCE_FAPI_URL: z.string().url().default("https://fapi.binance.com"),
  BINANCE_SPOT_URL: z
    .string()
    .url()
    .default("https://data-api.binance.vision"),
});
export type Env = z.infer<typeof EnvSchema>;
