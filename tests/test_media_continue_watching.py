import asyncio
import json
import sqlite3
import sys
import types
import unittest
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1] / "src" / "backend"
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

try:
    import aiosqlite  # noqa: F401
except ModuleNotFoundError:
    sys.modules["aiosqlite"] = types.ModuleType("aiosqlite")

from app.plugins.media.controller.media_db import MediaDb


class SqliteDb:
    def __init__(self):
        self.connection = sqlite3.connect(":memory:")
        self.connection.row_factory = sqlite3.Row
        self.connection.executescript(
            """CREATE TABLE media_progress (
                   media_type TEXT, tmdb_id INTEGER, season_number INTEGER,
                   episode_number INTEGER, position_seconds REAL,
                   duration_seconds REAL, completed INTEGER, last_watched TEXT
               );
               CREATE TABLE media_items (
                   media_type TEXT, tmdb_id INTEGER, title TEXT, metadata_json TEXT
               );"""
        )
        self.query = ""

    async def fetch_all(self, query, params=None):
        self.query = query
        return self.connection.execute(query, params or []).fetchall()


class MediaContinueWatchingTests(unittest.TestCase):
    def test_returns_unfinished_movies_and_episodes_in_ui_shape(self):
        db = SqliteDb()
        db.connection.executemany(
            """INSERT INTO media_items(media_type, tmdb_id, title, metadata_json)
               VALUES (?, ?, ?, ?)""",
            [
                ("movie", 550, "Fight Club", json.dumps({"poster_path": "/fight.jpg"})),
                ("series", 1396, "Breaking Bad", json.dumps({"poster_path": "/breaking-bad.jpg"})),
            ],
        )
        db.connection.executemany(
            """INSERT INTO media_progress(
                   media_type, tmdb_id, season_number, episode_number,
                   position_seconds, duration_seconds, completed, last_watched
               ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            [
                ("movie", 550, 0, 0, 120, 7200, 0, "2026-12-27T12:00:00+00:00"),
                ("series", 1396, 2, 2, 600, 2400, 0, "2026-12-27T10:00:00+00:00"),
                ("series", 1396, 2, 3, 900, 2400, 0, "2026-12-27T11:00:00+00:00"),
                ("series", 1396, 2, 4, 2400, 2400, 1, "2026-12-27T12:30:00+00:00"),
            ],
        )
        db.connection.commit()

        result = asyncio.run(MediaDb(db).get_continue_watching())

        self.assertIn("p.completed = 0", db.query)
        self.assertIn("p.position_seconds > 0", db.query)
        self.assertIn("PARTITION BY p.media_type, p.tmdb_id", db.query)
        self.assertEqual(result[0]["media_type"], "movie")
        self.assertEqual(result[0]["title"], "Fight Club")
        self.assertEqual(result[0]["progress_seconds"], 120)
        self.assertEqual(len(result), 1)

    def test_returns_latest_unfinished_episode_per_series(self):
        db = SqliteDb()
        db.connection.execute(
            """INSERT INTO media_items(media_type, tmdb_id, title, metadata_json)
               VALUES (?, ?, ?, ?)""",
            ("series", 1396, "Breaking Bad", json.dumps({"poster_path": "/breaking-bad.jpg"})),
        )
        db.connection.executemany(
            """INSERT INTO media_progress(
                   media_type, tmdb_id, season_number, episode_number,
                   position_seconds, duration_seconds, completed, last_watched
               ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            [
                ("series", 1396, 2, 2, 600, 2400, 0, "2026-12-27T10:00:00+00:00"),
                ("series", 1396, 2, 3, 900, 2400, 0, "2026-12-27T11:00:00+00:00"),
            ],
        )
        db.connection.commit()

        result = asyncio.run(MediaDb(db).get_continue_watching())

        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["media_type"], "episode")
        self.assertEqual(result[0]["series_tmdb_id"], 1396)
        self.assertEqual(result[0]["season_number"], 2)
        self.assertEqual(result[0]["episode_number"], 3)


if __name__ == "__main__":
    unittest.main()
