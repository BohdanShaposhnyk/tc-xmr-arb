import { describe, expect, it } from "vitest";
import { createBinanceMarkClient } from "./marks.js";
import { isMarkStale } from "./stale.js";
import type { FetchLike } from "./http.js";

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

describe("binance mark adapter", () => {
  it("reads XMRUSDT indexPrice and RUNEUSDT last, then computes fair value", async () => {
    const seen: string[] = [];
    const fetchFn: FetchLike = async (input) => {
      seen.push(input);
      if (input.includes("/fapi/v1/premiumIndex?symbol=XMRUSDT")) {
        return jsonResponse({
          symbol: "XMRUSDT",
          markPrice: "410.89951724",
          indexPrice: "411.10800000",
          time: 1798240009000,
        });
      }
      if (input.includes("/api/v3/ticker/price?symbol=RUNEUSDT")) {
        return jsonResponse({ symbol: "RUNEUSDT", price: "0.48500000" });
      }
      return jsonResponse({ msg: "unmocked" }, 500);
    };

    const client = createBinanceMarkClient({
      fapiUrl: "https://fapi.binance.com",
      spotUrl: "https://data-api.binance.vision",
      fetchFn,
      nowMs: () => 1_700_000_000_000,
    });

    const marks = await client.fetchMarks();
    expect(marks.xmrIndexUsd).toBe("411.10800000");
    expect(marks.runeLastUsd).toBe("0.48500000");
    expect(marks.fairRunePerXmr).toBe("847.645360824742");
    expect(marks.xmrQuotedAtMs).toBe(1_700_000_000_000);
    expect(seen).toEqual([
      "https://fapi.binance.com/fapi/v1/premiumIndex?symbol=XMRUSDT",
      "https://data-api.binance.vision/api/v3/ticker/price?symbol=RUNEUSDT",
    ]);
  });

  it("returns null when either mark is missing", async () => {
    const client = createBinanceMarkClient({
      fapiUrl: "https://fapi.binance.com",
      spotUrl: "https://data-api.binance.vision",
      fetchFn: async () => jsonResponse({ msg: "missing" }, 500),
    });
    expect(await client.fetchMarksOrNull()).toBeNull();
  });
});

describe("mark stale checks", () => {
  const marks = {
    xmrIndexUsd: "411.10800000",
    runeLastUsd: "0.48500000",
    fairRunePerXmr: "847.645360824742",
    xmrQuotedAtMs: 1_000,
    runeQuotedAtMs: 1_000,
  };

  it("is fresh at 10 seconds and stale after 10 seconds", () => {
    expect(isMarkStale(marks, 11_000, 10_000)).toBe(false);
    expect(isMarkStale(marks, 11_001, 10_000)).toBe(true);
    expect(isMarkStale(null, 11_000, 10_000)).toBe(true);
  });
});
