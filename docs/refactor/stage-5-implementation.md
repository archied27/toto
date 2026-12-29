# Stage 5 Implementation Note

## Existing files involved

- `src/backend/app/core/plugin_manager.py`
- `src/backend/app/schemas/base_plugin.py`
- `src/backend/app/schemas/plugin_contract.py`
- `src/backend/main.py`

## Existing behavior preserved

- Plugins still live in `app/plugins/*/plugin.py`.
- `BasePlugin.setup(Core)`, routers, command registration, WebSocket forwarding,
  and state load/save methods remain unchanged.
- Existing route prefixes and plugin functionality remain unchanged.
- Companion Mode and frontend plugin organization are unaffected.

## Implementation

- Added `PluginRegistry` for plugin instances, manifests, lifecycle status, and
  startup errors.
- Updated `PluginManager` to retain initialized instances.
- Startup failures are isolated to the failing plugin.
- Shutdown saves retained plugin instances instead of rediscovering classes.
- Added read-only `/plugins` and `/plugins/{plugin_id}` APIs.
