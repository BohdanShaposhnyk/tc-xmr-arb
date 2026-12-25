import { describe, expect, it } from "vitest";
import { defaultBotConfig } from "@xmr-bot/protocol";
import { assertSchema, listTables, openDatabase } from "./open.js";
import { REQUIRED_TABLES } from "./schema.js";

describe("sqlite schema", () => {
  it("creates config, snapshots, rounds, fills, and events tables", () => {
    const db = openDatabase(":memory:");
    assertSchema(db);
    expect(listTables(db)).toEqual([...REQUIRED_TABLES].sort());

    const row = db.prepare("SELECT json FROM config WHERE id = 1").get() as {
      json: string;
    };
    expect(JSON.parse(row.json)).toEqual(defaultBotConfig);
    db.close();
  });

  it("stores a round, fill, snapshot, and event", () => {
    const db = openDatabase(":memory:");
    const now = Date.now();

    db.prepare(
      `INSERT INTO snapshots (kind, mode, rune_amount, xmr_amount, created_at_ms)
       VALUES ('arm', 'paper', '1000', '2', ?)`,
    ).run(now);

    db.prepare(
      `INSERT INTO rounds (
        id, mode, status, direction, opened_at_ms, timeout_at_ms,
        pre_rune, pre_xmr, clip_in_amount, clip_in_asset, entry_edge_bps
      ) VALUES (?, 'paper', 'open', 'rune_to_xmr', ?, ?, '1000', '2', '100000000', 'THOR.RUNE', 50)`,
    ).run("round-1", now, now + 7_200_000);

    db.prepare(
      `INSERT INTO fills (
        id, round_id, mode, kind, from_asset, to_asset, amount_in, min_out, status, created_at_ms
      ) VALUES ('fill-1', 'round-1', 'paper', 'entry', 'THOR.RUNE', 'XMR-XMR', '100000000', '1', 'pending', ?)`,
    ).run(now);

    db.prepare(
      `INSERT INTO events (type, severity, message, payload_json, created_at_ms)
       VALUES ('start', 'info', 'paper started', '{}', ?)`,
    ).run(now);

    const round = db.prepare("SELECT status FROM rounds WHERE id = 'round-1'").get() as {
      status: string;
    };
    expect(round.status).toBe("open");
    db.close();
  });
});
