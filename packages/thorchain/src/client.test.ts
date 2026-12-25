import { describe, expect, it } from "vitest";
import { createThorchainClient } from "./client.js";
import { deriveXmrHaltState, normalizeMimir } from "./halt.js";
import { quoteQuery } from "./quote.js";
import { isQuoteStale } from "./stale.js";
import type { FetchLike } from "./http.js";

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const networkBody = {
  native_tx_fee_rune: "2000000",
  native_outbound_fee_rune: "2000000",
  xmr_active_vault_ready: false,
  block_time_ms: "6000",
};

const mimirBody = {
  HALTTRADING: 0,
  HALTTHORCHAIN: 0,
  HALTCHAINGLOBAL: 0,
  HALTSIGNING: 0,
  HALTSECUREDGLOBAL: 0,
  HALTXMRCHAIN: 1,
  HALTSCANNERXMR: 1,
};

const lastblockBody = [
  {
    chain: "BTC",
    last_observed_in: 981605,
    last_signed_out: 29257240,
    thorchain: 29257249,
  },
];

const quoteBody = {
  expected_amount_out: "18923",
  fees: {
    asset: "XMR-XMR",
    affiliate: "0",
    outbound: "0",
    liquidity: "19",
    total: "19",
    slippage_bps: 9,
    total_bps: 9,
  },
  expiry: 1798240962,
  recommended_min_amount_in: "0",
};

const inboundBody = [
  {
    chain: "BTC",
    halted: false,
    global_trading_paused: false,
    chain_trading_paused: false,
  },
];

const mockFetch = (routes: Record<string, unknown>): FetchLike => {
  return async (input) => {
    const url = new URL(input);
    const key = `${url.pathname}${url.search}`;
    const pathKey = url.pathname;
    const matched = Object.entries(routes).find(([route]) => {
      if (route.includes("?")) {
        return key.endsWith(route);
      }
      return pathKey.endsWith(route);
    });
    if (matched !== undefined) {
      return jsonResponse(matched[1]);
    }
    const poolMatch = pathKey.match(/\/thorchain\/pool\/(.+)$/);
    if (poolMatch !== null && routes.poolMissing === true) {
      return jsonResponse({
        code: 3,
        message: `pool: ${decodeURIComponent(poolMatch[1] ?? "")} doesn't exist: invalid request`,
      });
    }
    return jsonResponse({ code: 5, message: `unmocked ${key}` }, 500);
  };
};

describe("thorchain quote query", () => {
  it("forces streaming interval and quantity to 1 and omits affiliate fields", () => {
    expect(
      quoteQuery({
        fromAsset: "THOR.RUNE",
        toAsset: "XMR-XMR",
        amountIn: "100000000",
        destination: "thor1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqnrql8a",
      }),
    ).toEqual({
      from_asset: "THOR.RUNE",
      to_asset: "XMR-XMR",
      amount: "100000000",
      streaming_interval: "1",
      streaming_quantity: "1",
      destination: "thor1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqnrql8a",
    });
  });
});

describe("thorchain client reads", () => {
  it("reads height, fee, pool, balances, and a 1/1 quote from a configurable base URL", async () => {
    const seen: string[] = [];
    const fetchFn: FetchLike = async (input, init) => {
      seen.push(input);
      const headers = new Headers(init?.headers);
      expect(headers.get("cache-control")).toBe("no-cache");
      expect(headers.get("x-client-id")).toBe("test-client");
      return mockFetch({
        "/thorchain/lastblock": lastblockBody,
        "/thorchain/network": networkBody,
        "/thorchain/mimir": mimirBody,
        "/thorchain/inbound_addresses": inboundBody,
        "/thorchain/pool/XMR.XMR": {
          code: 3,
          message: "pool: XMR.XMR doesn't exist: invalid request",
        },
        "/cosmos/bank/v1beta1/balances/thor1test": {
          balances: [
            { denom: "rune", amount: "250000000" },
            { denom: "xmr-xmr", amount: "150000000" },
          ],
        },
        "/thorchain/quote/swap?from_asset=THOR.RUNE&to_asset=XMR-XMR&amount=100000000&streaming_interval=1&streaming_quantity=1&height=29257249":
          quoteBody,
      })(input, init);
    };

    const client = createThorchainClient({
      baseUrl: "https://gateway.liquify.com/chain/thorchain_api",
      clientId: "test-client",
      fetchFn,
      nowMs: () => 1_700_000_000_000,
      quoteMinIntervalMs: 0,
    });

    expect(await client.getLatestHeight()).toBe(29257249);
    expect((await client.getNetwork()).native_tx_fee_rune).toBe("2000000");
    expect(await client.getPool("XMR.XMR")).toEqual({
      status: "missing",
      asset: "XMR.XMR",
      message: "pool: XMR.XMR doesn't exist: invalid request",
    });

    const balances = await client.getBalances("thor1test");
    expect(balances.rune).toBe("2.5");
    expect(balances.xmr).toBe("1.5");

    const quote = await client.quoteSwap({
      fromAsset: "THOR.RUNE",
      toAsset: "XMR-XMR",
      amountIn: "100000000",
    });
    expect(quote.streamingInterval).toBe(1);
    expect(quote.streamingQuantity).toBe(1);
    expect(quote.height).toBe(29257249);
    expect(quote.expectedOut).toBe("18923");
    expect(seen.some((url) => url.includes("streaming_interval=1"))).toBe(true);
    expect(seen.some((url) => url.includes("affiliate"))).toBe(false);
  });

  it("falls back to /bank/balances when the cosmos path is unavailable", async () => {
    const client = createThorchainClient({
      baseUrl: "https://thornode.example",
      fetchFn: mockFetch({
        "/bank/balances/thor1test": {
          result: [{ denom: "rune", amount: "100000000" }],
        },
      }),
      quoteMinIntervalMs: 0,
    });
    const balances = await client.getBalances("thor1test");
    expect(balances.runeBaseUnits).toBe("100000000");
    expect(balances.xmrBaseUnits).toBe("0");
  });
});

describe("xmr halt derivation", () => {
  it("halts when XMR chain, scanner, pool, and vault are not ready", () => {
    const halt = deriveXmrHaltState({
      mimir: normalizeMimir(mimirBody),
      pool: {
        status: "missing",
        asset: "XMR.XMR",
        message: "pool: XMR.XMR doesn't exist: invalid request",
      },
      network: networkBody,
      inbound: inboundBody,
    });
    expect(halt.halted).toBe(true);
    expect(halt.reasons).toEqual(
      expect.arrayContaining([
        "HALTXMRCHAIN",
        "HALTSCANNERXMR",
        "XMR.XMR pool is not listed",
        "xmr_active_vault_ready=false",
        "XMR inbound address is not listed",
      ]),
    );
  });

  it("is healthy only when XMR trading, signing, scanner, pool, and inbound are live", () => {
    const halt = deriveXmrHaltState({
      mimir: normalizeMimir({
        HALTTRADING: 0,
        HALTTHORCHAIN: 0,
        HALTCHAINGLOBAL: 0,
        HALTSIGNING: 0,
        HALTSECUREDGLOBAL: 0,
        HALTXMRCHAIN: 0,
        HALTSCANNERXMR: 0,
      }),
      pool: {
        status: "ok",
        pool: {
          asset: "XMR.XMR",
          status: "Available",
          balance_asset: "1",
          balance_rune: "1",
          trading_halted: false,
        },
      },
      network: { ...networkBody, xmr_active_vault_ready: true },
      inbound: [
        {
          chain: "XMR",
          halted: false,
          global_trading_paused: false,
          chain_trading_paused: false,
        },
      ],
    });
    expect(halt).toEqual({ halted: false, reasons: [] });
  });
});

describe("quote stale checks", () => {
  it("treats a quote as stale when it is not from the latest block", () => {
    expect(isQuoteStale(10, 10)).toBe(false);
    expect(isQuoteStale(10, 11)).toBe(true);
    expect(isQuoteStale(null, 11)).toBe(true);
  });
});
