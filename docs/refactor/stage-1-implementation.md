# Stage 1 Implementation Note

## Existing files involved

- `src/frontend/src/plugins/types.ts`
- `src/frontend/src/plugins/index.ts`
- `src/frontend/src/plugins/*/index.tsx`
- `src/frontend/src/dashboard/CompanionMode.tsx`
- `src/backend/app/schemas/base_plugin.py`
- `src/backend/app/core/plugin_manager.py`
- `src/backend/app/schemas/base_command.py`
- `docs/refactor/current-architecture.md`
- `docs/refactor/plugin-inventory.md`

## Existing behaviour to preserve

- All seven plugin IDs remain unchanged.
- Frontend executable components remain in frontend manifests.
- Existing plugin pages, widget components, command renderers, and routes remain
  unchanged.
- Landscape Companion Mode remains available and continues to prefer a
  plugin-specific companion widget, then fall back to the plugin hero widget.
- Write confirmation and AI tool discovery behaviour remain unchanged.
- Existing page priority and dashboard priority behaviour remain unchanged.

## Proposed files

Add:

- `src/frontend/src/plugins/contracts.ts`
- `src/backend/app/schemas/plugin_contract.py`
- `tests/test_plugin_contract.py`

Modify:

- Frontend plugin types and manifests.
- `BasePlugin` to expose an optional serializable manifest descriptor.
- `PluginManager` to validate and retain registered plugin manifests.
- Refactor progress and decisions documents.

## Mismatch adaptation

The repository has separate frontend and backend manifests today. Stage 1 will
define a compatible serializable contract for both sides, while keeping React
components in the frontend. It will not make the backend return executable
components or internal filesystem paths.

## Compatibility implications

- Manifest version `1` is the initial stable format.
- The frontend keeps `label` temporarily alongside the target `name` field.
- Unknown manifest fields are ignored by validators so older/newer clients do
  not break each other.
- Unsupported manifest major versions are rejected.
- Plugin IDs and existing routes do not change.
- Companion Mode is represented as optional dashboard metadata and is not
  required for every plugin.

## Testing implications

Contract tests will cover:

- Valid plugin descriptors.
- Stable plugin ID validation.
- Namespaced capability, widget, event, folder, and API resource IDs.
- Unknown-field compatibility.
- Unsupported manifest versions.
- API error response shape.
- Backend manifest derivation for all existing plugin IDs.

