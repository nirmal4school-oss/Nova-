-- NOVA OS Arcade SQLite Library Schema (Phase 4)
-- Target: /var/lib/nova/arcade.db (1 GB RAM handheld; WAL mode + bounded cache)

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY,
  system_id TEXT NOT NULL,
  rom_path TEXT NOT NULL UNIQUE,
  rom_filename TEXT NOT NULL,
  title TEXT NOT NULL,
  normalized_title TEXT NOT NULL,
  region TEXT,
  description TEXT,
  developer TEXT,
  publisher TEXT,
  release_year INTEGER,
  genre TEXT,
  players TEXT,
  cover_path TEXT,
  background_path TEXT,
  screenshot_paths_json TEXT NOT NULL DEFAULT '[]',
  logo_path TEXT,
  custom_artwork_locked INTEGER NOT NULL DEFAULT 0,
  is_favourite INTEGER NOT NULL DEFAULT 0,
  play_count INTEGER NOT NULL DEFAULT 0,
  playtime_seconds INTEGER NOT NULL DEFAULT 0,
  last_played_at TEXT,
  added_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  file_mtime_ms INTEGER NOT NULL DEFAULT 0,
  is_present INTEGER NOT NULL DEFAULT 1,
  metadata_source TEXT,
  metadata_updated_at TEXT
);

CREATE TABLE IF NOT EXISTS collections (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS collection_games (
  collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (collection_id, game_id)
);

CREATE TABLE IF NOT EXISTS play_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  emulator_cmd TEXT NOT NULL,
  started_at TEXT NOT NULL,
  ended_at TEXT NOT NULL,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  exit_code INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS artwork_cache (
  cache_key TEXT PRIMARY KEY,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  asset_type TEXT NOT NULL CHECK (asset_type IN ('cover', 'background', 'screenshot', 'logo')),
  local_path TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  provider TEXT NOT NULL,
  last_accessed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS scrape_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('screenscraper', 'thegamesdb')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'in_progress', 'completed', 'failed', 'paused')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_retry_at TEXT,
  last_error TEXT,
  UNIQUE(game_id, provider)
);

CREATE INDEX IF NOT EXISTS idx_games_system_title ON games(system_id, normalized_title);
CREATE INDEX IF NOT EXISTS idx_games_last_played ON games(last_played_at DESC);
CREATE INDEX IF NOT EXISTS idx_games_play_count ON games(play_count DESC);
CREATE INDEX IF NOT EXISTS idx_games_favourite ON games(is_favourite, normalized_title);
CREATE INDEX IF NOT EXISTS idx_games_added ON games(added_at DESC);
CREATE INDEX IF NOT EXISTS idx_artwork_lru ON artwork_cache(last_accessed_at ASC);

INSERT OR IGNORE INTO schema_migrations (version, description)
VALUES (1, 'Initial NOVA OS Arcade schema with collections, playtime, artwork cache, and scrape queue');
