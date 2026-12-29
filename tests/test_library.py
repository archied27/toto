import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
FRONTEND = ROOT / "src" / "frontend" / "src"


class LibraryTests(unittest.TestCase):
    def test_default_folders_cover_existing_plugins(self):
        source = (FRONTEND / "plugins" / "libraryConfig.ts").read_text(encoding="utf-8")
        for plugin_id in ("tasks", "habits", "calendar", "spotify", "media", "weather"):
            self.assertIn(f"'{plugin_id}'", source)
        for folder_id in ("productivity", "entertainment", "environment"):
            self.assertIn(folder_id, source)

    def test_library_supports_search_favourites_and_recents(self):
        source = (FRONTEND / "components" / "LibraryDestination.tsx").read_text(encoding="utf-8")
        self.assertIn("Search Library", source)
        self.assertIn("Favourites", source)
        self.assertIn("Recently opened", source)
        self.assertIn("toto.library.favourites", source)
        self.assertIn("toto.library.recents", source)

    def test_library_uses_square_colored_liquid_glass_cards(self):
        source = (FRONTEND / "components" / "LibraryDestination.tsx").read_text(encoding="utf-8")
        config = (FRONTEND / "plugins" / "libraryConfig.ts").read_text(encoding="utf-8")
        self.assertIn("aspect-square", source)
        self.assertIn("backdrop-blur", source)
        self.assertIn("pluginLibraryColors", source)
        self.assertIn("glow", config)

    def test_toto_navigation_uses_a_distinct_sparkles_icon(self):
        source = (FRONTEND / "components" / "BottomNavigation.tsx").read_text(encoding="utf-8")
        self.assertIn("Sparkles", source)
        self.assertIn("icon: Sparkles", source)

    def test_library_has_folder_and_plugin_states(self):
        source = (FRONTEND / "components" / "LibraryDestination.tsx").read_text(encoding="utf-8")
        self.assertIn("selectedFolder", source)
        self.assertIn("This folder is empty", source)
        self.assertIn("Plugin page unavailable", source)
        self.assertIn("onBack", source)

    def test_app_opens_plugin_directly_with_library_hash(self):
        app = (FRONTEND / "App.tsx").read_text(encoding="utf-8")
        self.assertIn("openLibraryPlugin", app)
        self.assertIn("closeLibraryPlugin", app)
        self.assertIn("#library/${pluginId}", app)

    def test_companion_mode_is_unchanged(self):
        companion = (FRONTEND / "dashboard" / "CompanionMode.tsx").read_text(encoding="utf-8")
        app = (FRONTEND / "App.tsx").read_text(encoding="utf-8")
        self.assertIn("CompanionMode", app)
        self.assertIn("widgets.companion", companion)


if __name__ == "__main__":
    unittest.main()
