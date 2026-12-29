from abc import ABC, abstractmethod
from fastapi import APIRouter
from app.core.core import Core
from app.schemas.plugin_contract import (
    PluginManifest,
    PluginNavigationMetadata,
)

class BasePlugin(ABC):
    @abstractmethod
    def setup(self, core: Core) -> None: ...

    @abstractmethod
    def get_router(self) -> APIRouter: ...

    @abstractmethod
    def get_ws_events(self) -> [str]: ...

    @abstractmethod
    def get_command(self): ...

    @abstractmethod
    def get_name(self) -> str: ...

    @abstractmethod
    async def load_state(self) -> None: ...

    @abstractmethod
    async def save_state(self) -> None: ...

    def get_manifest(self) -> PluginManifest:
        """Serializable plugin metadata. Frontend components stay in the frontend."""
        plugin_id = self.get_name()
        command = self.get_command() if hasattr(self, "get_command") else None
        name = getattr(command, "label", plugin_id.title()) if command else plugin_id.title()
        description = getattr(command, "description", "") if command else ""
        capabilities = (
            tuple(
                f"{plugin_id}.{intent.name}"
                for intent in command.get_intents()
                if getattr(intent, "name", None)
            )
            if command and hasattr(command, "get_intents")
            else ()
        )
        return PluginManifest(
            id=plugin_id,
            name=name,
            description=description,
            navigation=PluginNavigationMetadata(
                enabled=plugin_id != "web",
                route=plugin_id if plugin_id != "web" else None,
            ),
            capabilities=capabilities,
            events=tuple(self.get_ws_events()),
        )