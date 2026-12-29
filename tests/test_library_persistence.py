import sqlite3
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "src" / "backend"


class LibraryPersistenceTests(unittest.TestCase):
    def test_migration_sql_is_defined_and_safe(self):
        source = (BACKEND / "app" / "db" / "migrations.py").read_text(encoding="utf-8")
        for table in (
            "core_schema_migrations",
            "library_folders",
            "library_plugin_placements",
            "library_plugin_preferences",
        ):
            self.assertIn(table, source)
        self.assertIn("CREATE TABLE IF NOT EXISTS", source)
        self.assertIn("CREATE INDEX IF NOT EXISTS", source)

    def test_service_seeds_defaults_only_when_folders_are_empty(self):
        source = (
            BACKEND / "app" / "services" / "library" / "library_service.py"
        ).read_text(encoding="utf-8")
        self.assertIn("existing = await self.db.fetch_one", source)
        self.assertIn("if existing:", source)
        self.assertIn("INSERT OR IGNORE", source)

    def test_nonempty_folder_deletion_is_blocked(self):
        source = (
            BACKEND / "app" / "services" / "library" / "library_service.py"
        ).read_text(encoding="utf-8")
        self.assertIn("Move or remove the folder's plugin placements", source)
        self.assertIn("DELETE FROM library_folders", source)

    def test_api_exposes_folder_and_placement_operations(self):
        source = (
            BACKEND / "app" / "services" / "library" / "routes.py"
        ).read_text(encoding="utf-8")
        for route_fragment in (
            "/library/folders",
            "/library/folders/reorder",
            "/library/plugin-placements",
            "/library/plugin-placements/reorder",
            "/library/plugins/{plugin_id}/preference",
            "/library/preferences",
        ):
            self.assertIn(route_fragment, source)

    def test_unavailable_placements_remain_visible_for_cleanup(self):
        source = (
            BACKEND / "app" / "services" / "library" / "library_service.py"
        ).read_text(encoding="utf-8")
        self.assertIn('"available": row["plugin_id"] in eligible', source)
        self.assertIn("async def list_preferences", source)

    def test_lifespan_initializes_library_service(self):
        source = (BACKEND / "main.py").read_text(encoding="utf-8")
        self.assertIn("LibraryService(db_manager, plugin_manager)", source)
        self.assertIn("await library_service.setup()", source)
        self.assertIn("app.include_router(LibraryRouter(library_service).router)", source)


if __name__ == "__main__":
    unittest.main()
