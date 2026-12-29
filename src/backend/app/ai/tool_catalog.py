"""Hierarchical, on-demand discovery for LLM-callable tools."""

from __future__ import annotations

import re
from copy import deepcopy
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from app.schemas.base_command import BaseCommand, IntentSpec

TOOL_NAME_RE = re.compile(r"^[a-zA-Z0-9_-]{1,64}$")


def intent_to_tool(spec: IntentSpec) -> dict:
    """Convert an IntentSpec into an OpenAI function-tool definition."""
    if not TOOL_NAME_RE.match(spec.name):
        raise ValueError(f"Intent name {spec.name!r} is not a valid OpenAI tool name")
    parameters = spec.slots.model_json_schema() if spec.slots else {"type": "object", "properties": {}}
    return {
        "type": "function",
        "function": {
            "name": spec.name,
            "description": spec.description,
            "parameters": parameters,
        },
    }


def _plugin_tool_definition(spec: IntentSpec) -> dict:
    definition = intent_to_tool(spec)
    if spec.type == "write":
        definition["function"]["description"] += (
            " User confirmation is required before this action runs."
        )
    return definition


DISCOVERY_TOOL_NAME = "browse_tool_catalog"
DISCOVERY_TOOL = {
    "type": "function",
    "function": {
        "name": DISCOVERY_TOOL_NAME,
        "description": (
            "Browse Toto's tool folders. Omit folder_id to list plugin and "
            "connected-device folders. Pass a folder_id from the result to "
            "open it and inspect its child folders and tools."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "folder_id": {
                    "type": "string",
                    "description": "Folder ID returned by a previous catalog listing. Omit for the root.",
                },
            },
            "additionalProperties": False,
        },
    },
}


class ToolCatalog:
    def __init__(self, plugins: list[BaseCommand], device_sources: list[dict] | None = None):
        self._root_folders: list[dict] = []
        self._folders: dict[str, dict] = {}

        for plugin in plugins:
            tools = [
                {
                    "name": spec.name,
                    "label": spec.command_name or spec.name,
                    "description": spec.description,
                    "group": spec.group,
                    "requires_confirmation": spec.type == "write",
                    "definition": _plugin_tool_definition(spec),
                }
                for spec in plugin.get_intents()
                if spec.type in ("read", "write")
            ]
            self._add_source(
                source_id=f"plugin:{plugin.name}",
                label=getattr(plugin, "label", plugin.name),
                description=getattr(plugin, "description", ""),
                tools=tools,
            )

        for source in device_sources or []:
            self._add_source(
                source_id=f"device:{source['device_id']}",
                label=source["label"],
                description=source["description"],
                tools=source["tools"],
            )

    def _add_source(self, source_id: str, label: str, description: str, tools: list[dict]) -> None:
        source_folder = {
            "folder_id": source_id,
            "label": label,
            "description": description,
            "folders": [],
            "tools": [],
        }
        self._folders[source_id] = source_folder
        self._root_folders.append(source_folder)

        grouped_folders: dict[str, dict] = {}
        for tool in tools:
            group = tool.get("group")
            target = source_folder
            if group:
                if group not in grouped_folders:
                    group_folder = {
                        "folder_id": f"{source_id}:group:{len(grouped_folders)}",
                        "label": group,
                        "description": f"Tools for {group.lower()}.",
                        "folders": [],
                        "tools": [],
                    }
                    grouped_folders[group] = group_folder
                    source_folder["folders"].append(group_folder)
                    self._folders[group_folder["folder_id"]] = group_folder
                target = grouped_folders[group]
            target["tools"].append(tool)

    def open_folder(self, folder_id: str | None = None) -> dict:
        if folder_id is None:
            return {
                "label": "Available tools",
                "folders": [self._folder_summary(folder) for folder in self._root_folders],
                "tools": [],
            }

        folder = self._folders.get(folder_id)
        if folder is None:
            raise ValueError(f"Unknown tool folder: {folder_id}")

        return {
            "folder_id": folder_id,
            "label": folder["label"],
            "description": folder["description"],
            "folders": [self._folder_summary(child) for child in folder["folders"]],
            "tools": [self._tool_summary(tool) for tool in folder["tools"]],
        }

    def tools_for_folder(self, folder_id: str | None) -> list[dict]:
        if folder_id is None:
            return []
        folder = self._folders.get(folder_id)
        if folder is None:
            raise ValueError(f"Unknown tool folder: {folder_id}")
        return [deepcopy(tool["definition"]) for tool in folder["tools"]]

    @staticmethod
    def tools_for_request(active_tools: list[dict]) -> list[dict]:
        return [deepcopy(DISCOVERY_TOOL), *active_tools]

    @staticmethod
    def _folder_summary(folder: dict) -> dict:
        return {
            "folder_id": folder["folder_id"],
            "label": folder["label"],
            "description": folder["description"],
        }

    @staticmethod
    def _tool_summary(tool: dict) -> dict:
        summary = {
            "name": tool["name"],
            "label": tool["label"],
            "description": tool["description"],
        }
        if tool.get("requires_confirmation"):
            summary["requires_confirmation"] = True
        return summary
