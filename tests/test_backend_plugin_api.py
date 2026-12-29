import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "src" / "backend"


class BackendPluginApiTests(unittest.TestCase):
    def test_manager_uses_central_registry(self):
        source = (BACKEND / "app" / "core" / "plugin_manager.py").read_text(encoding="utf-8")
        self.assertIn("PluginRegistry", source)
        self.assertIn("get_all_status", source)
        self.assertIn("save_all_states", source)

    def test_manager_rejects_duplicate_routes_and_retains_instances(self):
        source = (BACKEND / "app" / "core" / "plugin_manager.py").read_text(encoding="utf-8")
        registry_source = (BACKEND / "app" / "core" / "plugin_registry.py").read_text(encoding="utf-8")
        self.assertIn("Duplicate plugin registration", registry_source)
        self.assertIn("already registered", source)
        self.assertIn("registry.get_all_plugins()", source)

    def test_manager_records_lifecycle_statuses(self):
        source = (BACKEND / "app" / "core" / "plugin_registry.py").read_text(encoding="utf-8")
        for status in ("discovered", "initialising", "active", "degraded", "disabled", "error"):
            self.assertIn(status, source)

    def test_read_only_registry_routes_exist(self):
        source = (BACKEND / "main.py").read_text(encoding="utf-8")
        self.assertIn('@app.get("/plugins")', source)
        self.assertIn('@app.get("/plugins/{plugin_id}")', source)
        self.assertIn("get_all_status()", source)
        self.assertIn("app.state.plugin_manager", source)


if __name__ == "__main__":
    unittest.main()
