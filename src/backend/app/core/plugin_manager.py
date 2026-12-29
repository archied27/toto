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
from fastapi import FastAPI
from app.core.websocket_manager import WebSocketManager
from app.core.core import Core
from app.core.command import router as CommandRouter

class PluginManager:
    def __init__(self, core: Core, app: FastAPI, ws_manager: WebSocketManager):
        self.core = core
        self.app = app
        self.router = app.router
        self.ws_manager = ws_manager
        self._plugin_manifests = {}

    async def register_plugins(self) -> None:
        """
        registers plugins
        sets them up with core and adds to router
        """
        for dirpath, dirnames, filenames in os.walk("app/plugins/"):
            if 'plugin.py' in filenames:
                # each folder in plugins with a plugin.py file
                plugin = self.get_plugin_object(dirpath + "/plugin.py")
                await plugin.setup(self.core)
                self.add_router(plugin, plugin.get_name())
                await self.ws_manager.forward_many(plugin.get_ws_events())
                await plugin.load_state()
                if hasattr(plugin, "get_command"):
                    CommandRouter.register_plugin(plugin.get_command())
                manifest = plugin.get_manifest()
                self._plugin_manifests[manifest.id] = manifest

    def get_plugin_manifests(self) -> list[dict]:
        """Return validated, serializable plugin metadata for later registry APIs."""
        return [
            self._plugin_manifests[plugin_id].to_dict()
            for plugin_id in sorted(self._plugin_manifests)
        ]


    def add_router(self, plugin, name) -> None:
        """
        adds plugins routes to the http router
        takes in plugin class
        """
        try:
            self.app.include_router(plugin.get_router(), prefix=f"/{name}", tags=[name])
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
        for dirpath, dirnames, filenames in os.walk("app/plugins/"):
            if 'plugin.py' in filenames:
                plugin = self.get_plugin_object(dirpath + "/plugin.py")
                await plugin.save_state()