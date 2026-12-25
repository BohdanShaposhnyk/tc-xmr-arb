import { describe, expect, it } from "vitest";
import {
  BotConfigPatchSchema,
  BotConfigSchema,
  defaultBotConfig,
} from "./config.js";
import { EnvSchema } from "./env.js";
import { HealthResponseSchema } from "./status.js";

describe("protocol config", () => {
  it("accepts the agreed defaults", () => {
    expect(BotConfigSchema.parse(defaultBotConfig)).toEqual(defaultBotConfig);
    expect(defaultBotConfig.entryEdgeBps).toBe(50);
    expect(defaultBotConfig.minClipUsd).toBe(30);
    expect(defaultBotConfig.liveCapUsd).toBe(100);
    expect(defaultBotConfig.flattenLossBps).toBe(25);
    expect(defaultBotConfig.inventoryFloorPct).toBe(15);
    expect(defaultBotConfig.paperStartingBookUsd).toBe(1000);
  });

  it("rejects flatten loss outside the 20-30 bps band", () => {
    expect(() =>
      BotConfigSchema.parse({ ...defaultBotConfig, flattenLossBps: 19 }),
    ).toThrow();
    expect(() =>
      BotConfigSchema.parse({ ...defaultBotConfig, flattenLossBps: 31 }),
    ).toThrow();
  });

  it("accepts a partial config patch", () => {
    expect(BotConfigPatchSchema.parse({ liveCapUsd: 150 })).toEqual({
      liveCapUsd: 150,
    });
  });
});

describe("protocol env and health", () => {
  it("parses env defaults", () => {
    const env = EnvSchema.parse({
      API_BEARER_KEY: "test-key",
      THORNODE_URL: "https://thornode.thorchain.network",
      THORCHAIN_RPC_URL: "https://rpc.thorchain.network",
    });
    expect(env.API_HOST).toBe("127.0.0.1");
    expect(env.THORCHAIN_NETWORK).toBe("mainnet");
    expect(env.THOR_MNEMONIC).toBe("");
  });

  it("parses the health payload", () => {
    expect(
      HealthResponseSchema.parse({ ok: true, service: "xmr-bot-api" }),
    ).toEqual({ ok: true, service: "xmr-bot-api" });
  });
});
