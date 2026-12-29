"""Small numbered SQLite migration runner for core application tables."""

from app.db.manager import DBManager


CORE_LIBRARY_MIGRATION = """
CREATE TABLE IF NOT EXISTS core_schema_migrations (
    version INTEGER PRIMARY KEY,
    applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS library_folders (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT 'folder',
    position INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS library_plugin_placements (
    folder_id TEXT NOT NULL,
    plugin_id TEXT NOT NULL,
    position INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (folder_id, plugin_id),
    FOREIGN KEY (folder_id) REFERENCES library_folders(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_library_plugin_placements_plugin
    ON library_plugin_placements(plugin_id);
CREATE INDEX IF NOT EXISTS idx_library_plugin_placements_folder
    ON library_plugin_placements(folder_id, position);

CREATE TABLE IF NOT EXISTS library_plugin_preferences (
    plugin_id TEXT PRIMARY KEY,
    is_favourite INTEGER NOT NULL DEFAULT 0,
    recently_opened_at TEXT,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
"""


async def run_core_migrations(db: DBManager) -> None:
    await db.execute_many(CORE_LIBRARY_MIGRATION, None)
    row = await db.fetch_one(
        "SELECT 1 FROM core_schema_migrations WHERE version = ?",
        [1],
    )
    if row:
        return
    await db.execute(
        "INSERT INTO core_schema_migrations(version) VALUES (?)",
        [1],
    )
