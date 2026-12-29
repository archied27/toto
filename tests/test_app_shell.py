import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
FRONTEND = ROOT / "src" / "frontend" / "src"


class AppShellTests(unittest.TestCase):
    def test_four_top_level_destinations_exist(self):
        source = (FRONTEND / "components" / "BottomNavigation.tsx").read_text(encoding="utf-8")
        for destination in ("home", "plan", "library", "toto"):
            self.assertIn(destination, source)

    def test_shared_shell_components_exist(self):
        for relative in (
            "components/AppShell.tsx",
            "components/PageShell.tsx",
            "components/SharedStates.tsx",
        ):
            self.assertTrue((FRONTEND / relative).exists())

    def test_app_shell_uses_safe_area_and_accessible_navigation(self):
        shell = (FRONTEND / "components" / "AppShell.tsx").read_text(encoding="utf-8")
        navigation = (FRONTEND / "components" / "BottomNavigation.tsx").read_text(encoding="utf-8")
        self.assertIn("safe-area-inset-bottom", navigation)
        self.assertIn("aria-label=\"Main navigation\"", navigation)
        self.assertIn('id="main-content"', shell)

    def test_library_folder_destination_is_kept_under_shared_shell(self):
        app = (FRONTEND / "App.tsx").read_text(encoding="utf-8")
        library = (FRONTEND / "components" / "LibraryDestination.tsx").read_text(encoding="utf-8")
        self.assertIn("LibraryDestination", app)
        self.assertIn("Folders", library)
        self.assertIn("Search", library)

    def test_toto_and_plan_destinations_exist(self):
        toto = (FRONTEND / "components" / "TotoDestination.tsx").read_text(encoding="utf-8")
        plan = (FRONTEND / "components" / "PlanDestination.tsx").read_text(encoding="utf-8")
        self.assertIn("onOpenTools", toto)
        self.assertIn("onNavigate", toto)
        self.assertIn("<CommandBar", toto)
        self.assertIn("Calendar", plan)
        self.assertIn("Tasks", plan)
        self.assertIn("Habits", plan)

    def test_companion_mode_remains_in_app(self):
        app = (FRONTEND / "App.tsx").read_text(encoding="utf-8")
        companion = (FRONTEND / "dashboard" / "CompanionMode.tsx").read_text(encoding="utf-8")
        self.assertIn("CompanionMode", app)
        self.assertIn("isLandscape", app)
        self.assertIn("widgets.companion", companion)


if __name__ == "__main__":
    unittest.main()
