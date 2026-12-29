import sys
import unittest
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1] / "src" / "backend"
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.plugin_registry import PluginLifecycleStatus, PluginRegistry
from app.schemas.plugin_contract import PluginManifest


class FakePlugin:
    def __init__(self, plugin_id: str, manifest: PluginManifest | None = None):
        self.plugin_id = plugin_id
        self.manifest = manifest or PluginManifest(
            id=plugin_id,
            name=plugin_id.title(),
            description=f"{plugin_id} plugin",
        )

    def get_name(self) -> str:
        return self.plugin_id

    def get_manifest(self) -> PluginManifest:
        return self.manifest


class PluginRegistryTests(unittest.TestCase):
    def test_register_and_lookup_plugin(self):
        registry = PluginRegistry()
        plugin = FakePlugin("tasks")

        record = registry.register(plugin)

        self.assertEqual(record.status, PluginLifecycleStatus.DISCOVERED)
        self.assertIs(registry.get_plugin("tasks"), plugin)
        self.assertEqual(registry.get_status("tasks")["id"], "tasks")

    def test_duplicate_registration_is_rejected(self):
        registry = PluginRegistry()
        registry.register(FakePlugin("tasks"))

        with self.assertRaisesRegex(ValueError, "Duplicate plugin registration"):
            registry.register(FakePlugin("tasks"))

    def test_invalid_plugin_id_is_rejected(self):
        with self.assertRaises(ValueError):
            PluginRegistry().register(FakePlugin("Tasks"))

    def test_manifest_id_must_match_plugin_name(self):
        registry = PluginRegistry()
        plugin = FakePlugin(
            "tasks",
            PluginManifest(id="weather", name="Weather"),
        )

        with self.assertRaisesRegex(ValueError, "does not match"):
            registry.register(plugin)

    def test_lifecycle_status_and_error_are_available(self):
        registry = PluginRegistry()
        registry.register(FakePlugin("habits"))

        registry.set_status(
            "habits",
            PluginLifecycleStatus.DEGRADED,
            "State load failed",
        )

        status = registry.get_status("habits")
        self.assertEqual(status["status"], "degraded")
        self.assertEqual(status["error"], "State load failed")
        self.assertEqual(len(registry.get_all_status()), 1)

    def test_status_for_unknown_plugin_is_none(self):
        registry = PluginRegistry()
        self.assertIsNone(registry.get_plugin("missing"))
        self.assertIsNone(registry.get_status("missing"))
        self.assertEqual(registry.get_all_plugins(), [])


if __name__ == "__main__":
    unittest.main()
