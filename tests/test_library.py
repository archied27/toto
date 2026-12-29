import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
FRONTEND = ROOT / "src" / "frontend" / "src"


class LibraryTests(unittest.TestCase):
    def test_folders_and_placements_are_backend_owned(self):
        source = (FRONTEND / "components" / "LibraryDestination.tsx").read_text(encoding="utf-8")
        api = (FRONTEND / "lib" / "libraryApi.ts").read_text(encoding="utf-8")
        self.assertIn("libraryApi.listFolders()", source)
        self.assertIn("libraryApi.listFolderPlugins(folder.id)", source)
        self.assertNotIn("libraryFolders", source)
        self.assertIn("listFolders", api)

    def test_library_supports_search_favourites_and_recents(self):
        source = (FRONTEND / "components" / "LibraryDestination.tsx").read_text(encoding="utf-8")
        self.assertIn("Search Library", source)
        self.assertIn("Favourites", source)
        self.assertIn("Recently opened", source)
        self.assertIn("libraryApi.updateFavourite", source)
        self.assertIn("libraryApi.markRecent", source)

    def test_library_uses_square_colored_cards(self):
        source = (FRONTEND / "components" / "LibraryDestination.tsx").read_text(encoding="utf-8")
        config = (FRONTEND / "plugins" / "libraryConfig.ts").read_text(encoding="utf-8")
        self.assertIn("aspect-square", source)
        self.assertNotIn("blur-2xl", source)
        self.assertIn("pluginLibraryColors", source)
        self.assertIn("accent", config)
        self.assertNotIn("libraryFolders", config)

    def test_toto_navigation_uses_a_distinct_sparkles_icon(self):
        source = (FRONTEND / "components" / "BottomNavigation.tsx").read_text(encoding="utf-8")
        self.assertIn("Sparkles", source)
        self.assertIn("icon: Sparkles", source)

    def test_library_has_folder_and_plugin_states(self):
        source = (FRONTEND / "components" / "LibraryDestination.tsx").read_text(encoding="utf-8")
        self.assertIn("selectedFolder", source)
        self.assertIn("This folder is empty", source)
        self.assertIn("Plugin page unavailable", source)
        self.assertIn("placement.available", source)
        self.assertIn("onBack", source)
        self.assertIn("Unavailable plugin:", source)
        self.assertIn("role=\"alert\"", source)
        self.assertIn("Loading Library", source)

    def test_library_organization_controls_require_edit_mode(self):
        source = (FRONTEND / "components" / "LibraryDestination.tsx").read_text(encoding="utf-8")
        self.assertIn("aria-pressed={isEditMode}", source)
        self.assertIn("{isEditMode && availableToAdd.length > 0 && (", source)
        self.assertIn(") : isEditMode ? (", source)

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
