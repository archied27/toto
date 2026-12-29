"""In-memory registry for backend plugin instances and lifecycle state."""

from dataclasses import dataclass
from enum import Enum
from typing import Any, Optional

from app.schemas.plugin_contract import PluginManifest, validate_plugin_id


class PluginLifecycleStatus(str, Enum):
    DISCOVERED = "discovered"
    INITIALISING = "initialising"
    ACTIVE = "active"
    DEGRADED = "degraded"
    DISABLED = "disabled"
    ERROR = "error"


@dataclass
class PluginRecord:
    plugin: Any
    manifest: PluginManifest
    status: PluginLifecycleStatus = PluginLifecycleStatus.DISCOVERED
    error: Optional[str] = None

    def to_dict(self) -> dict:
        return {
            "id": self.manifest.id,
            "name": self.manifest.name,
            "description": self.manifest.description,
            "version": self.manifest.version,
            "status": self.status.value,
            "error": self.error,
            "navigation": {
                "enabled": self.manifest.navigation.enabled,
                "route": self.manifest.navigation.route,
                "defaultFolder": self.manifest.navigation.default_folder,
            },
            "dashboard": {
                "enabled": self.manifest.dashboard.enabled,
                "widgetIds": list(self.manifest.dashboard.widget_ids),
                "companionEnabled": self.manifest.dashboard.companion_enabled,
            },
            "capabilities": list(self.manifest.capabilities),
            "events": list(self.manifest.events),
        }


class PluginRegistry:
    def __init__(self) -> None:
        self._records: dict[str, PluginRecord] = {}

    def register(self, plugin: Any) -> PluginRecord:
        plugin_id = plugin.get_name()
        validate_plugin_id(plugin_id)
        if plugin_id in self._records:
            raise ValueError(f"Duplicate plugin registration: {plugin_id}")

        try:
            manifest = plugin.get_manifest()
        except Exception:
            manifest = PluginManifest(
                id=plugin_id,
                name=plugin_id.title(),
            )
        if manifest.id != plugin_id:
            raise ValueError(
                f"Plugin manifest ID '{manifest.id}' does not match plugin name '{plugin_id}'"
            )

        record = PluginRecord(
            plugin=plugin,
            manifest=manifest,
            status=PluginLifecycleStatus.DISCOVERED,
        )
        self._records[plugin_id] = record
        return record

    def get_plugin(self, plugin_id: str) -> Optional[Any]:
        record = self._records.get(plugin_id)
        return record.plugin if record else None

    def get_record(self, plugin_id: str) -> Optional[PluginRecord]:
        return self._records.get(plugin_id)

    def get_all_plugins(self) -> list[Any]:
        return [
            self._records[plugin_id].plugin
            for plugin_id in sorted(self._records)
        ]

    def get_status(self, plugin_id: str) -> Optional[dict]:
        record = self._records.get(plugin_id)
        return record.to_dict() if record else None

    def get_all_status(self) -> list[dict]:
        return [
            self._records[plugin_id].to_dict()
            for plugin_id in sorted(self._records)
        ]

    def set_status(
        self,
        plugin_id: str,
        status: PluginLifecycleStatus,
        error: Optional[str] = None,
    ) -> None:
        record = self._records.get(plugin_id)
        if record is None:
            raise KeyError(f"Unknown plugin: {plugin_id}")
        record.status = status
        record.error = error

    def refresh_manifest(self, plugin_id: str, plugin: Any) -> PluginManifest:
        record = self._records.get(plugin_id)
        if record is None:
            raise KeyError(f"Unknown plugin: {plugin_id}")
        manifest = plugin.get_manifest()
        if manifest.id != plugin_id:
            raise ValueError(
                f"Plugin manifest ID '{manifest.id}' does not match plugin name '{plugin_id}'"
            )
        record.manifest = manifest
        return manifest
