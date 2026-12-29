import sys
import unittest
from dataclasses import dataclass
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1] / "src" / "backend"
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.ai.tool_catalog import DISCOVERY_TOOL_NAME, ToolCatalog
@dataclass
class SampleIntent:
    name: str
    command_name: str
    description: str
    type: str
    examples: list[str]
    slots: object | None = None
    group: str | None = None


class SampleCommand:
    name = "tasks"
    label = "Tasks"
    description = "View and manage personal tasks."

    def get_intents(self):
        return [
            SampleIntent("today_tasks", "Show Today's Tasks", "List tasks for today.", "read",
                         ["what are my tasks today"], group="Task views"),
            SampleIntent("add_task", "Add A Task", "Create a task.", "write",
                         ["add a task"], group="Task management"),
            SampleIntent("show_tasks", "Show Tasks", "Open the tasks page.", "nav",
                         ["open tasks"]),
            SampleIntent("task_overview", "Task Overview", "Give a high-level task summary.",
                         "read", ["summarize my tasks"]),
        ]


class ToolCatalogTests(unittest.TestCase):
    def setUp(self):
        self.catalog = ToolCatalog(
            [SampleCommand()],
            [
                {
                    "device_id": "laptop",
                    "label": "My Laptop",
                    "description": "Tools available on my laptop.",
                    "tools": [
                        {
                            "name": "device__laptop__screenshot",
                            "label": "screenshot",
                            "description": "Capture the screen.",
                            "group": "Display",
                            "requires_confirmation": False,
                            "definition": {
                                "type": "function",
                                "function": {
                                    "name": "device__laptop__screenshot",
                                    "description": "Capture the screen.",
                                    "parameters": {"type": "object", "properties": {}},
                                },
                            },
                        },
                        {
                            "name": "device__laptop__shutdown",
                            "label": "shutdown",
                            "description": "Shut down the laptop.",
                            "group": "System",
                            "requires_confirmation": True,
                            "definition": {
                                "type": "function",
                                "function": {
                                    "name": "device__laptop__shutdown",
                                    "description": "Shut down the laptop.",
                                    "parameters": {"type": "object", "properties": {}},
                                },
                            },
                        },
                    ],
                }
            ],
        )

    def test_initial_request_exposes_only_catalog_browsing(self):
        tools = self.catalog.tools_for_request([])
        self.assertEqual(
            [tool["function"]["name"] for tool in tools],
            [DISCOVERY_TOOL_NAME],
        )

    def test_root_lists_sources_without_tool_schemas(self):
        result = self.catalog.open_folder()
        self.assertEqual(
            [folder["label"] for folder in result["folders"]],
            ["Tasks", "My Laptop"],
        )
        self.assertNotIn("parameters", str(result))

    def test_opening_plugin_exposes_ungrouped_tools_and_lists_groups(self):
        result = self.catalog.open_folder("plugin:tasks")
        self.assertEqual(
            [folder["label"] for folder in result["folders"]],
            ["Task views", "Task management"],
        )
        self.assertEqual([tool["name"] for tool in result["tools"]], ["task_overview"])
        self.assertEqual(
            self.catalog.tools_for_folder("plugin:tasks")[0]["function"]["name"],
            "task_overview",
        )

    def test_opening_group_exposes_only_its_tool_schemas(self):
        plugin = self.catalog.open_folder("plugin:tasks")
        task_views_id = plugin["folders"][0]["folder_id"]

        listing = self.catalog.open_folder(task_views_id)
        self.assertEqual([tool["name"] for tool in listing["tools"]], ["today_tasks"])
        self.assertNotIn("parameters", str(listing))
        self.assertEqual(
            self.catalog.tools_for_folder(task_views_id)[0]["function"]["name"],
            "today_tasks",
        )

    def test_write_tool_summaries_indicate_confirmation(self):
        plugin = self.catalog.open_folder("plugin:tasks")
        manage_id = next(
            folder["folder_id"]
            for folder in plugin["folders"]
            if folder["label"] == "Task management"
        )
        self.assertTrue(
            self.catalog.open_folder(manage_id)["tools"][0]["requires_confirmation"]
        )
        self.assertIn(
            "User confirmation is required",
            self.catalog.tools_for_folder(manage_id)[0]["function"]["description"],
        )

    def test_device_groups_are_browsable_and_flagged_writes_require_confirmation(self):
        device = self.catalog.open_folder("device:laptop")
        self.assertEqual([folder["label"] for folder in device["folders"]], ["Display", "System"])
        system_id = device["folders"][1]["folder_id"]
        write_tool = self.catalog.open_folder(system_id)["tools"][0]
        self.assertEqual(write_tool["name"], "device__laptop__shutdown")
        self.assertTrue(write_tool["requires_confirmation"])

    def test_nav_intents_are_not_listed_as_tools(self):
        folders = self.catalog.open_folder("plugin:tasks")["folders"]
        all_tool_names = [
            tool["name"] for tool in self.catalog.open_folder("plugin:tasks")["tools"]
        ]
        for folder in folders:
            folder_id = folder["folder_id"]
            all_tool_names.extend(
                tool["name"] for tool in self.catalog.open_folder(folder_id)["tools"]
            )
        self.assertNotIn("show_tasks", all_tool_names)

    def test_unknown_folder_is_rejected(self):
        with self.assertRaises(ValueError):
            self.catalog.open_folder("plugin:missing")


if __name__ == "__main__":
    unittest.main()
