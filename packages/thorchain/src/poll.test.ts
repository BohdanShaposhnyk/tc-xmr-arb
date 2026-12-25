import { describe, expect, it, vi } from "vitest";
import { createThorchainClient } from "./client.js";
import { createThorchainPoller } from "./poll.js";
import type { FetchLike } from "./http.js";

const jsonResponse = (body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });

describe("thorchain poller", () => {
  it("refreshes market data only when the THORChain height changes", async () => {
    vi.useFakeTimers();
    let height = 100;
    let networkReads = 0;
    const fetchFn: FetchLike = async (input) => {
      const url = new URL(input);
      if (url.pathname.endsWith("/thorchain/lastblock")) {
        return jsonResponse([
          {
            chain: "BTC",
            last_observed_in: 1,
            last_signed_out: 1,
            thorchain: height,
          },
        ]);
      }
      if (url.pathname.endsWith("/thorchain/network")) {
        networkReads += 1;
        return jsonResponse({
          native_tx_fee_rune: "2000000",
          xmr_active_vault_ready: false,
        });
      }
      if (url.pathname.endsWith("/thorchain/mimir")) {
        return jsonResponse({ HALTXMRCHAIN: 1, HALTSCANNERXMR: 1 });
      }
      if (url.pathname.endsWith("/thorchain/inbound_addresses")) {
        return jsonResponse([]);
      }
      if (url.pathname.includes("/thorchain/pool/")) {
        return jsonResponse({
          code: 3,
          message: "pool: XMR.XMR doesn't exist: invalid request",
        });
      }
      if (url.pathname.endsWith("/thorchain/quote/swap")) {
        return jsonResponse({
          code: 3,
          message:
            "failed to calculate min swap amount: fail to convert dest fee to src asset pool does not exist: invalid request",
        });
      }
      return jsonResponse({ code: 5, message: url.pathname });
    };

    const client = createThorchainClient({
      baseUrl: "https://thornode.example",
      fetchFn,
      quoteMinIntervalMs: 0,
    });
    const poller = createThorchainPoller({
      client,
      quoteRuneAmount: "100000000",
      quoteXmrAmount: "100000000",
      heightPollMs: 2000,
    });

    poller.start();
    await vi.runOnlyPendingTimersAsync();
    await Promise.resolve();
    await vi.waitFor(() => {
      expect(poller.latest()?.market.height).toBe(100);
    });
    expect(networkReads).toBe(1);

    await vi.advanceTimersByTimeAsync(2000);
    await vi.waitFor(() => {
      expect(networkReads).toBe(1);
    });

    height = 101;
    await vi.advanceTimersByTimeAsync(2000);
    await vi.waitFor(() => {
      expect(poller.latest()?.market.height).toBe(101);
    });
    expect(networkReads).toBe(2);
    expect(poller.latest()?.runeToXmr).toBeNull();
    expect(poller.latest()?.quoteError).toMatch(/pool does not exist/);

    poller.stop();
    vi.useRealTimers();
  });
});
