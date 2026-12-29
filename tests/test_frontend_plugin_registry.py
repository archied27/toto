import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
FRONTEND = ROOT / "src" / "frontend" / "src"


class FrontendPluginRegistryTests(unittest.TestCase):
    def test_registry_has_lookup_operations(self):
        source = (FRONTEND / "plugins" / "registry.ts").read_text(encoding="utf-8")
        for operation in (
            "get(id:",
            "list():",
            "listNavigable():",
            "getRouteMetadata(id:",
            "getWidgetMetadata(id:",
            "getPage(id:",
        ):
            self.assertIn(operation, source)

    def test_duplicate_registration_is_guarded(self):
        source = (FRONTEND / "plugins" / "registry.ts").read_text(encoding="utf-8")
        self.assertIn("is already registered", source)

    def test_current_plugins_are_registered_once_in_the_index(self):
        source = (FRONTEND / "plugins" / "index.ts").read_text(encoding="utf-8")
        for plugin_id in ("tasks", "weather", "media", "web", "habits", "calendar", "spotify"):
            self.assertIn(plugin_id, (FRONTEND / "plugins" / "index.ts").read_text(encoding="utf-8"))
        self.assertIn("pluginRegistry.register({ manifest })", source)

    def test_consumers_use_the_central_registry(self):
        for relative in (
            "hooks/pageRegistry.ts",
            "hooks/useCommandRegistry.ts",
            "dashboard/DashboardPage.tsx",
            "dashboard/CompanionMode.tsx",
            "components/StreamingLLMResponse.tsx",
        ):
            source = (FRONTEND / relative).read_text(encoding="utf-8")
            self.assertIn("pluginRegistry", source)

    def test_missing_pages_have_a_controlled_unavailable_state(self):
        unavailable = (
            FRONTEND / "components" / "PluginPageUnavailable.tsx"
        ).read_text(encoding="utf-8")
        app = (FRONTEND / "App.tsx").read_text(encoding="utf-8")
        self.assertIn("Plugin page unavailable", unavailable)
        self.assertIn("unavailablePluginPage", app)

    def test_companion_mode_is_not_removed(self):
        source = (FRONTEND / "dashboard" / "CompanionMode.tsx").read_text(encoding="utf-8")
        self.assertIn("pluginRegistry", source)
        self.assertIn("widgets.companion", source)
        self.assertIn("widgets.hero", source)


if __name__ == "__main__":
    unittest.main()
