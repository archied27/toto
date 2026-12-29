import sys
import unittest
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1] / "src" / "backend"
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.schemas.plugin_contract import (
    ApiError,
    MANIFEST_VERSION,
    PluginManifest,
    PluginNavigationMetadata,
    validate_api_resource_id,
    validate_capability_id,
    validate_event_id,
    validate_folder_id,
    validate_plugin_id,
    validate_widget_id,
)


class PluginContractTests(unittest.TestCase):
    def test_existing_plugin_ids_are_valid(self):
        for plugin_id in ("tasks", "weather", "media", "web", "habits", "calendar", "spotify"):
            with self.subTest(plugin_id=plugin_id):
                validate_plugin_id(plugin_id)

    def test_plugin_manifest_accepts_optional_metadata_and_ignores_unknown_fields(self):
        manifest = PluginManifest.from_dict({
            "id": "weather",
            "label": "Weather",
            "description": "Current conditions and forecasts",
            "version": "1",
            "navigation": {"enabled": True, "route": "weather", "futureField": True},
            "dashboard": {
                "enabled": True,
                "widgetIds": ["weather.companion"],
                "companionEnabled": True,
            },
            "capabilities": ["weather.show_current_weather"],
            "events": ["weather.updated"],
            "unknownFutureField": {"ignored": True},
        })

        self.assertEqual(manifest.version, MANIFEST_VERSION)
        self.assertEqual(manifest.name, "Weather")
        self.assertTrue(manifest.navigation.enabled)
        self.assertTrue(manifest.dashboard.companion_enabled)
        self.assertEqual(manifest.dashboard.widget_ids, ("weather.companion",))
        self.assertEqual(manifest.to_dict()["id"], "weather")

    def test_unsupported_manifest_major_version_is_rejected(self):
        with self.assertRaises(ValueError):
            PluginManifest.from_dict({
                "id": "tasks",
                "name": "Tasks",
                "version": "2.0.0",
            })

    def test_invalid_plugin_id_is_rejected(self):
        with self.assertRaises(ValueError):
            PluginManifest(
                id="Tasks",
                name="Tasks",
            )

    def test_namespaced_contract_ids_are_validated(self):
        validate_capability_id("spotify.now-playing")
        validate_widget_id("tasks.companion")
        validate_event_id("calendar.state_updated")
        validate_folder_id("productivity")
        validate_api_resource_id("calendar/events")

        for value, validator in (
            ("Tasks", validate_plugin_id),
            ("now_playing", validate_capability_id),
            ("hero", validate_widget_id),
            ("updated", validate_event_id),
            ("", validate_folder_id),
            ("Calendar Events", validate_api_resource_id),
        ):
            with self.subTest(value=value):
                with self.assertRaises(ValueError):
                    validator(value)

    def test_api_error_shape_is_stable(self):
        error = ApiError(
            code="resource_not_found",
            message="The requested resource was not found.",
            status=404,
        )
        self.assertEqual(
            error.to_dict(),
            {
                "code": "resource_not_found",
                "message": "The requested resource was not found.",
                "status": 404,
            },
        )

    def test_web_backend_manifest_can_disable_navigation_and_companion(self):
        manifest = PluginManifest(
            id="web",
            name="Web",
            description="Search the web for the assistant.",
            navigation=PluginNavigationMetadata(enabled=False),
        )
        data = manifest.to_dict()
        self.assertFalse(data["navigation"]["enabled"])
        self.assertFalse(data["dashboard"]["companionEnabled"])


if __name__ == "__main__":
    unittest.main()
