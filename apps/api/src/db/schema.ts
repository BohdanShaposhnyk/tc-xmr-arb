export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_migrations (
  id INTEGER PRIMARY KEY,
  applied_at_ms INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  json TEXT NOT NULL,
  updated_at_ms INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS bot_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  json TEXT NOT NULL,
  updated_at_ms INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('arm', 'topup', 'withdrawal', 'resnapshot')),
  mode TEXT NOT NULL CHECK (mode IN ('paper', 'live')),
  rune_amount TEXT NOT NULL,
  xmr_amount TEXT NOT NULL,
  created_at_ms INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS rounds (
  id TEXT PRIMARY KEY,
  mode TEXT NOT NULL CHECK (mode IN ('paper', 'live')),
  status TEXT NOT NULL CHECK (status IN ('open', 'closed', 'flattened', 'aborted')),
  direction TEXT NOT NULL CHECK (direction IN ('rune_to_xmr', 'xmr_to_rune')),
  opened_at_ms INTEGER NOT NULL,
  closed_at_ms INTEGER,
  timeout_at_ms INTEGER NOT NULL,
  pre_rune TEXT NOT NULL,
  pre_xmr TEXT NOT NULL,
  post_rune TEXT,
  post_xmr TEXT,
  clip_in_amount TEXT NOT NULL,
  clip_in_asset TEXT NOT NULL CHECK (clip_in_asset IN ('THOR.RUNE', 'XMR-XMR')),
  entry_edge_bps INTEGER,
  close_reason TEXT
);

CREATE TABLE IF NOT EXISTS fills (
  id TEXT PRIMARY KEY,
  round_id TEXT REFERENCES rounds(id),
  mode TEXT NOT NULL CHECK (mode IN ('paper', 'live')),
  kind TEXT NOT NULL CHECK (kind IN ('entry', 'close', 'flatten', 'manual', 'refund')),
  from_asset TEXT NOT NULL CHECK (from_asset IN ('THOR.RUNE', 'XMR-XMR')),
  to_asset TEXT NOT NULL CHECK (to_asset IN ('THOR.RUNE', 'XMR-XMR')),
  amount_in TEXT NOT NULL,
  amount_out TEXT,
  min_out TEXT NOT NULL,
  quote_height INTEGER,
  tx_hash TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'filled', 'refunded', 'failed')),
  created_at_ms INTEGER NOT NULL,
  settled_at_ms INTEGER
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warn', 'error')),
  message TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at_ms INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS wallet_lock (
  address TEXT PRIMARY KEY,
  pid INTEGER NOT NULL,
  acquired_at_ms INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_events_created ON events(created_at_ms);
CREATE INDEX IF NOT EXISTS idx_fills_round ON fills(round_id);
CREATE INDEX IF NOT EXISTS idx_rounds_status ON rounds(status);
CREATE INDEX IF NOT EXISTS idx_snapshots_created ON snapshots(created_at_ms);
`;

export const SCHEMA_VERSION = 1;

export const REQUIRED_TABLES = [
  "schema_migrations",
  "config",
  "bot_state",
  "snapshots",
  "rounds",
  "fills",
  "events",
  "wallet_lock",
] as const;
