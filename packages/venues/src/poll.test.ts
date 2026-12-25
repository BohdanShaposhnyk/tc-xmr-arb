import { describe, expect, it, vi } from "vitest";
import { createBinanceMarkClient } from "./marks.js";
import { createBinancePoller } from "./poll.js";
import type { FetchLike } from "./http.js";

const jsonResponse = (body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });

describe("binance poller", () => {
  it("polls marks every 2 seconds", async () => {
    vi.useFakeTimers();
    let reads = 0;
    const fetchFn: FetchLike = async (input) => {
      reads += 1;
      if (input.includes("premiumIndex")) {
        return jsonResponse({
          symbol: "XMRUSDT",
          indexPrice: "411.10800000",
        });
      }
      return jsonResponse({ symbol: "RUNEUSDT", price: "0.48500000" });
    };
    let now = 1_000;
    const client = createBinanceMarkClient({
      fapiUrl: "https://fapi.binance.com",
      spotUrl: "https://data-api.binance.vision",
      fetchFn,
      nowMs: () => now,
    });
    const poller = createBinancePoller({
      client,
      intervalMs: 2000,
      nowMs: () => now,
    });

    poller.start();
    await vi.waitFor(() => {
      expect(poller.latest()?.xmrIndexUsd).toBe("411.10800000");
    });
    expect(reads).toBe(2);

    now = 3_000;
    await vi.advanceTimersByTimeAsync(2000);
    await vi.waitFor(() => {
      expect(reads).toBe(4);
    });
    expect(poller.stale()).toBe(false);

    poller.stop();
    vi.useRealTimers();
  });
});
