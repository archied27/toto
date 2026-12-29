"""
registers all plugins in app/plugins folder
each plugin is a folder which must contain a plugin.py file
    this file must contain a class for the plugin which must have
    get_name(),
    setup(core), get_router() and get_ws_events()
"""

import os
import importlib.util
import inspect
import logging
from app.schemas.plugin_contract import validate_plugin_id
from fastapi import FastAPI
from app.core.websocket_manager import WebSocketManager
from app.core.core import Core
from app.core.command import router as CommandRouter
from app.core.plugin_registry import PluginLifecycleStatus, PluginRegistry

logger = logging.getLogger(__name__)

class PluginManager:
    def __init__(self, core: Core, app: FastAPI, ws_manager: WebSocketManager):
        self.core = core
        self.app = app
        self.router = app.router
        self.ws_manager = ws_manager
        self._plugin_manifests = {}
        self.registry = PluginRegistry()
        self._route_plugin_ids: set[str] = set()

    async def register_plugins(self) -> None:
        """
        registers plugins
        sets them up with core and adds to router
        """
        for dirpath, dirnames, filenames in os.walk("app/plugins/"):
            if 'plugin.py' not in filenames:
                continue
            plugin_path = os.path.join(dirpath, "plugin.py")
            plugin = self.get_plugin_object(plugin_path)
            await self.register(plugin)

    async def register(self, plugin: object) -> bool:
        """Discover, initialise, and register one plugin without crashing siblings."""
        plugin_id = plugin.get_name()
        try:
            validate_plugin_id(plugin_id)
        except Exception as error:
            logger.exception("Invalid plugin ID '%s': %s", plugin_id, error)
            return False
        if self.registry.get_record(plugin_id) is not None:
            logger.error("Failed to register plugin '%s': duplicate plugin ID", plugin_id)
            return False

        self.registry.register(plugin)
        self.registry.set_status(
            plugin_id,
            PluginLifecycleStatus.INITIALISING,
        )
        try:
            await plugin.setup(self.core)
        except Exception as error:
            message = f"Setup failed: {error}"
            logger.exception("Plugin '%s' setup failed", plugin_id)
            self.registry.set_status(plugin_id, PluginLifecycleStatus.ERROR, message)
            return False

        try:
            manifest = self.registry.refresh_manifest(plugin_id, plugin)
        except Exception as error:
            message = f"Manifest validation failed: {error}"
            logger.exception("Plugin '%s' manifest validation failed", plugin_id)
            self.registry.set_status(plugin_id, PluginLifecycleStatus.ERROR, message)
            return False

        try:
            self.add_router(plugin, plugin_id)
        except Exception as error:
            message = f"Route registration failed: {error}"
            logger.exception("Plugin '%s' route registration failed", plugin_id)
            self.registry.set_status(plugin_id, PluginLifecycleStatus.ERROR, message)
            return False

        try:
            await self.ws_manager.forward_many(plugin.get_ws_events())
        except Exception as error:
            logger.exception("Plugin '%s' WebSocket registration failed", plugin_id)
            self.registry.set_status(
                plugin_id,
                PluginLifecycleStatus.DEGRADED,
                f"WebSocket registration failed: {error}",
            )

        degraded_error = self.registry.get_record(plugin_id).error
        try:
            await plugin.load_state()
        except Exception as error:
            message = f"State load failed: {error}"
            logger.exception("Plugin '%s' state load failed", plugin_id)
            degraded_error = message

        if hasattr(plugin, "get_command"):
            try:
                CommandRouter.register_plugin(plugin.get_command())
            except Exception as error:
                message = f"Command registration failed: {error}"
                logger.exception("Plugin '%s' command registration failed", plugin_id)
                degraded_error = degraded_error or message

        self._plugin_manifests[manifest.id] = manifest
        self.registry.set_status(
            plugin_id,
            PluginLifecycleStatus.DEGRADED if degraded_error else PluginLifecycleStatus.ACTIVE,
            degraded_error,
        )
        return True

    def get_plugin_manifests(self) -> list[dict]:
        """Return validated, serializable plugin metadata for later registry APIs."""
        return [
            self._plugin_manifests[plugin_id].to_dict()
            for plugin_id in sorted(self._plugin_manifests)
        ]

    def get_plugin(self, plugin_id: str) -> object | None:
        return self.registry.get_plugin(plugin_id)

    def get_all_plugins(self) -> list[object]:
        return self.registry.get_all_plugins()

    def get_status(self, plugin_id: str) -> dict | None:
        return self.registry.get_status(plugin_id)

    def get_all_status(self) -> list[dict]:
        return self.registry.get_all_status()


    def add_router(self, plugin, name) -> None:
        """
        adds plugins routes to the http router
        takes in plugin class
        """
        if name in self._route_plugin_ids:
            raise ValueError(f"Router for plugin '{name}' is already registered")
        try:
            self.app.include_router(plugin.get_router(), prefix=f"/{name}", tags=[name])
            self._route_plugin_ids.add(name)
        except AttributeError:
            raise ValueError(f"No get_router() in: {type(plugin).__name__}")

    def get_plugin_object(self, path: str) -> object:
        """
        returns object of the plugin class
        takes in path to plugin.py file
        """
        spec = importlib.util.spec_from_file_location("plugin_name", path)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)

        classes = [
            obj for _, obj in inspect.getmembers(module, inspect.isclass)
            if obj.__module__ == module.__name__
        ]

        if not classes:
            raise ValueError(f"No class in: {path}")

        Plugin = classes[0]
        return Plugin()

    async def save_all_states(self) -> None:
        """
        saves state for all plugins
        """
        for plugin in self.registry.get_all_plugins():
            status = self.registry.get_status(plugin.get_name())
            if status and status["status"] == PluginLifecycleStatus.ERROR.value:
                continue
            try:
                await plugin.save_state()
            except Exception as error:
                plugin_id = plugin.get_name()
                logger.exception("Plugin '%s' state save failed", plugin_id)
                self.registry.set_status(
                    plugin_id,
                    PluginLifecycleStatus.DEGRADED,
                    f"State save failed: {error}",
                )