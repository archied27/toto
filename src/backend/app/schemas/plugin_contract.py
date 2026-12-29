"""Stable, serializable contracts for Life OS plugin metadata."""

from dataclasses import asdict, dataclass, field
import re
from typing import Iterable, Optional


MANIFEST_VERSION = "1"

PLUGIN_ID_RE = re.compile(r"^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$")
CAPABILITY_ID_RE = re.compile(
    r"^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\.[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$"
)
WIDGET_ID_RE = CAPABILITY_ID_RE
EVENT_ID_RE = re.compile(
    r"^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*\.[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$"
)
FOLDER_ID_RE = re.compile(r"^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$")
API_RESOURCE_ID_RE = re.compile(
    r"^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*(?:/[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*)*$"
)


@dataclass(frozen=True)
class PluginNavigationMetadata:
    enabled: bool = True
    route: Optional[str] = None
    default_folder: Optional[str] = None


@dataclass(frozen=True)
class PluginDashboardMetadata:
    enabled: bool = False
    widget_ids: tuple[str, ...] = field(default_factory=tuple)
    companion_enabled: bool = False


@dataclass(frozen=True)
class PluginManifest:
    id: str
    name: str
    description: str = ""
    version: str = MANIFEST_VERSION
    navigation: PluginNavigationMetadata = field(default_factory=PluginNavigationMetadata)
    dashboard: PluginDashboardMetadata = field(default_factory=PluginDashboardMetadata)
    capabilities: tuple[str, ...] = field(default_factory=tuple)
    events: tuple[str, ...] = field(default_factory=tuple)

    def __post_init__(self) -> None:
        validate_plugin_id(self.id)
        if not self.name.strip():
            raise ValueError(f'Plugin "{self.id}" requires a name')
        validate_manifest_version(self.version)
        for capability_id in self.capabilities:
            validate_capability_id(capability_id)
        for event_id in self.events:
            validate_event_id(event_id)
        for widget_id in self.dashboard.widget_ids:
            validate_widget_id(widget_id)

    @classmethod
    def from_dict(cls, raw: dict) -> "PluginManifest":
        """Forward-compatible decoder: unknown fields are ignored."""
        plugin_id = raw.get("id")
        name = raw.get("name", raw.get("label"))
        if not isinstance(plugin_id, str):
            raise ValueError("Plugin manifest requires a string id")
        if not isinstance(name, str) or not name.strip():
            raise ValueError(f'Plugin "{plugin_id}" requires a name')

        navigation_raw = raw.get("navigation") or {}
        dashboard_raw = raw.get("dashboard") or {}
        navigation = PluginNavigationMetadata(
            enabled=bool(navigation_raw.get("enabled", True)),
            route=navigation_raw.get("route"),
            default_folder=navigation_raw.get("defaultFolder"),
        )
        dashboard = PluginDashboardMetadata(
            enabled=bool(dashboard_raw.get("enabled", False)),
            widget_ids=tuple(
                str(item) for item in dashboard_raw.get("widgetIds", [])
                if isinstance(item, str)
            ),
            companion_enabled=bool(dashboard_raw.get("companionEnabled", False)),
        )

        return cls(
            id=plugin_id,
            name=name,
            description=str(raw.get("description", "")),
            version=str(raw.get("version", MANIFEST_VERSION)),
            navigation=navigation,
            dashboard=dashboard,
            capabilities=tuple(
                str(item) for item in raw.get("capabilities", [])
                if isinstance(item, str)
            ),
            events=tuple(str(item) for item in raw.get("events", []) if isinstance(item, str)),
        )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "version": self.version,
            "navigation": {
                "enabled": self.navigation.enabled,
                "route": self.navigation.route,
                "defaultFolder": self.navigation.default_folder,
            },
            "dashboard": {
                "enabled": self.dashboard.enabled,
                "widgetIds": list(self.dashboard.widget_ids),
                "companionEnabled": self.dashboard.companion_enabled,
            },
            "capabilities": list(self.capabilities),
            "events": list(self.events),
        }


@dataclass(frozen=True)
class ApiError:
    code: str
    message: str
    status: int
    details: Optional[dict] = None

    def to_dict(self) -> dict:
        data = asdict(self)
        if data["details"] is None:
            data.pop("details")
        return data


def validate_plugin_id(plugin_id: str) -> None:
    if not PLUGIN_ID_RE.fullmatch(plugin_id):
        raise ValueError(f"Invalid plugin ID: {plugin_id}")


def validate_capability_id(capability_id: str) -> None:
    if not CAPABILITY_ID_RE.fullmatch(capability_id):
        raise ValueError(f"Invalid capability ID: {capability_id}")


def validate_widget_id(widget_id: str) -> None:
    if not WIDGET_ID_RE.fullmatch(widget_id):
        raise ValueError(f"Invalid widget ID: {widget_id}")


def validate_event_id(event_id: str) -> None:
    if not EVENT_ID_RE.fullmatch(event_id):
        raise ValueError(f"Invalid event ID: {event_id}")


def validate_folder_id(folder_id: str) -> None:
    if not FOLDER_ID_RE.fullmatch(folder_id):
        raise ValueError(f"Invalid folder ID: {folder_id}")


def validate_api_resource_id(resource_id: str) -> None:
    if not API_RESOURCE_ID_RE.fullmatch(resource_id):
        raise ValueError(f"Invalid API resource ID: {resource_id}")


def validate_manifest_version(version: str) -> None:
    major = version.split(".", 1)[0]
    if major != MANIFEST_VERSION:
        raise ValueError(
            f'Unsupported plugin manifest version "{version}"; '
            f"supported major is {MANIFEST_VERSION}"
        )
