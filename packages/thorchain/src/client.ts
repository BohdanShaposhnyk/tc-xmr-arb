import type { HaltState } from "@xmr-bot/protocol";
import { parseBankBalances, type NativeBalances } from "./balances.js";
import { isPoolMissingError, ThorchainError } from "./errors.js";
import { deriveXmrHaltState, normalizeMimir, type PoolRead } from "./halt.js";
import { getJson, type FetchLike, type ThorchainHttpConfig } from "./http.js";
import {
  mapQuoteResponse,
  quoteQuery,
  XMR_POOL_ASSET,
  type SwapQuoteRequest,
  type ThorchainSwapQuote,
} from "./quote.js";
import {
  CosmosBalancesSchema,
  InboundAddressesSchema,
  LastBlockResponseSchema,
  MimirSchema,
  NetworkSchema,
  PoolSchema,
  QuoteSwapResponseSchema,
  ThorchainBankBalancesSchema,
  type ThorchainMimir,
  type ThorchainNetwork,
} from "./schemas.js";

export type ThorchainClientConfig = {
  readonly baseUrl: string;
  readonly clientId?: string;
  readonly fetchFn?: FetchLike;
  readonly nowMs?: () => number;
  readonly quoteMinIntervalMs?: number;
};

export type ThorchainMarketSnapshot = {
  readonly height: number;
  readonly network: ThorchainNetwork;
  readonly nativeTxFeeRune: string;
  readonly mimir: ThorchainMimir;
  readonly pool: PoolRead;
  readonly halt: HaltState;
  readonly fetchedAtMs: number;
};

const defaultFetch: FetchLike = (input, init) => fetch(input, init);

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

export class ThorchainClient {
  readonly #http: ThorchainHttpConfig;
  readonly #nowMs: () => number;
  readonly #quoteMinIntervalMs: number;
  #lastQuoteAtMs = 0;
  #quoteChain: Promise<void> = Promise.resolve();

  constructor(config: ThorchainClientConfig) {
    this.#http = {
      baseUrl: config.baseUrl,
      clientId: config.clientId ?? "",
      fetchFn: config.fetchFn ?? defaultFetch,
    };
    this.#nowMs = config.nowMs ?? Date.now;
    this.#quoteMinIntervalMs = config.quoteMinIntervalMs ?? 1000;
  }

  async getLatestHeight(): Promise<number> {
    const body = await getJson(this.#http, "/thorchain/lastblock");
    const entries = LastBlockResponseSchema.parse(body);
    if (entries.length === 0) {
      throw new ThorchainError("lastblock response did not include a THORChain height");
    }
    return Math.max(...entries.map((entry) => entry.thorchain));
  }

  async getNetwork(): Promise<ThorchainNetwork> {
    const body = await getJson(this.#http, "/thorchain/network");
    return NetworkSchema.parse(body);
  }

  async getMimir(): Promise<ThorchainMimir> {
    const body = await getJson(this.#http, "/thorchain/mimir");
    return normalizeMimir(MimirSchema.parse(body));
  }

  async getPool(asset: string): Promise<PoolRead> {
    try {
      const body = await getJson(
        this.#http,
        `/thorchain/pool/${encodeURIComponent(asset)}`,
      );
      return { status: "ok", pool: PoolSchema.parse(body) };
    } catch (error) {
      if (isPoolMissingError(error) && error instanceof ThorchainError) {
        return { status: "missing", asset, message: error.message };
      }
      throw error;
    }
  }

  async getInboundAddresses() {
    const body = await getJson(this.#http, "/thorchain/inbound_addresses");
    return InboundAddressesSchema.parse(body);
  }

  async getBalances(address: string): Promise<NativeBalances> {
    try {
      const body = await getJson(
        this.#http,
        `/cosmos/bank/v1beta1/balances/${encodeURIComponent(address)}`,
      );
      CosmosBalancesSchema.parse(body);
      return parseBankBalances(body);
    } catch (cosmosError) {
      try {
        const body = await getJson(
          this.#http,
          `/bank/balances/${encodeURIComponent(address)}`,
        );
        ThorchainBankBalancesSchema.parse(body);
        return parseBankBalances(body);
      } catch {
        throw cosmosError;
      }
    }
  }

  async quoteSwap(request: SwapQuoteRequest): Promise<ThorchainSwapQuote> {
    return this.#enqueueQuote(async () => {
      const height = request.height ?? (await this.getLatestHeight());
      const body = await getJson(
        this.#http,
        "/thorchain/quote/swap",
        quoteQuery({ ...request, height }),
      );
      const response = QuoteSwapResponseSchema.parse(body);
      return mapQuoteResponse({
        request,
        response,
        height,
        quotedAtMs: this.#nowMs(),
      });
    });
  }

  async readMarketSnapshot(poolAsset = XMR_POOL_ASSET): Promise<ThorchainMarketSnapshot> {
    const [height, network, mimir, pool, inbound] = await Promise.all([
      this.getLatestHeight(),
      this.getNetwork(),
      this.getMimir(),
      this.getPool(poolAsset),
      this.getInboundAddresses(),
    ]);
    return {
      height,
      network,
      nativeTxFeeRune: network.native_tx_fee_rune,
      mimir,
      pool,
      halt: deriveXmrHaltState({ mimir, pool, network, inbound }),
      fetchedAtMs: this.#nowMs(),
    };
  }

  async #enqueueQuote<T>(work: () => Promise<T>): Promise<T> {
    const run = this.#quoteChain.then(async () => {
      const waitMs = this.#quoteMinIntervalMs - (this.#nowMs() - this.#lastQuoteAtMs);
      if (this.#lastQuoteAtMs > 0 && waitMs > 0) {
        await sleep(waitMs);
      }
      try {
        return await work();
      } finally {
        this.#lastQuoteAtMs = this.#nowMs();
      }
    });
    this.#quoteChain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }
}

export const createThorchainClient = (
  config: ThorchainClientConfig,
): ThorchainClient => new ThorchainClient(config);
