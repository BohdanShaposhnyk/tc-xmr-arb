import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { defaultBotConfig } from "@xmr-bot/protocol";
import { REQUIRED_TABLES, SCHEMA_SQL, SCHEMA_VERSION } from "./schema.js";

export type BotDatabase = DatabaseSync;

export function openDatabase(sqlitePath: string): BotDatabase {
  if (sqlitePath !== ":memory:") {
    mkdirSync(dirname(sqlitePath), { recursive: true });
  }

  const db = new DatabaseSync(sqlitePath);
  db.exec("PRAGMA foreign_keys = ON;");
  if (sqlitePath !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL;");
  }
  migrate(db);
  seedDefaults(db);
  return db;
}

export function migrate(db: BotDatabase): void {
  db.exec(SCHEMA_SQL);
  const applied = db
    .prepare("SELECT id FROM schema_migrations WHERE id = ?")
    .get(SCHEMA_VERSION) as { id: number } | undefined;
  if (!applied) {
    db.prepare(
      "INSERT INTO schema_migrations (id, applied_at_ms) VALUES (?, ?)",
    ).run(SCHEMA_VERSION, Date.now());
  }
}

export function listTables(db: BotDatabase): string[] {
  const rows = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .all() as Array<{ name: string }>;
  return rows.map((row) => row.name);
}

export function assertSchema(db: BotDatabase): void {
  const tables = new Set(listTables(db));
  for (const table of REQUIRED_TABLES) {
    if (!tables.has(table)) {
      throw new Error(`missing SQLite table: ${table}`);
    }
  }
}

function seedDefaults(db: BotDatabase): void {
  const existing = db.prepare("SELECT id FROM config WHERE id = 1").get() as
    | { id: number }
    | undefined;
  if (existing) {
    return;
  }
  db.prepare(
    "INSERT INTO config (id, json, updated_at_ms) VALUES (1, ?, ?)",
  ).run(JSON.stringify(defaultBotConfig), Date.now());
}
