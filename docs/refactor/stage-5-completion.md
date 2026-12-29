# Stage 5 Completion Report

## Stage

Stage 5 — Backend plugin manager and registry

## Status

Complete

## Summary

- Added a central `PluginRegistry` for plugin instances and lifecycle records.
- Updated `PluginManager` to retain initialized plugin instances.
- Preserved filesystem discovery and `BasePlugin.setup(Core)`.
- Added duplicate ID and duplicate route rejection.
- Added lifecycle statuses for discovered, initialising, active, degraded,
  disabled, and error states.
- Isolated optional plugin startup failures from unrelated plugins.
- Updated shutdown to save retained plugin instances.
- Added read-only `/plugins` and `/plugins/{plugin_id}` API routes.

## Files added

- `src/backend/app/core/plugin_registry.py`
- `tests/test_plugin_registry.py`
- `tests/test_backend_plugin_api.py`
- `docs/refactor/stage-5-implementation.md`
- `docs/refactor/stage-5-completion.md`

## Files modified

- `src/backend/app/core/plugin_manager.py`
- `src/backend/main.py`
- `docs/refactor/progress.md`
- `docs/refactor/decisions.md`

## Database/API changes

- No database schema changes.
- Added read-only `GET /plugins`.
- Added read-only `GET /plugins/{plugin_id}`.

## Behaviour preserved

- Existing plugin paths and route prefixes are unchanged.
- Existing `BasePlugin`, `BaseCommand`, and router setup remain unchanged.
- Companion Mode and frontend plugin organization are unchanged.
- Write confirmation and AI tool routing are unchanged.

## Tests

- Added plugin registry duplicate, invalid ID, manifest mismatch, lifecycle,
  status, and lookup tests.
- Added source-contract tests for manager, routes, and lifecycle states.

## Commands run

- Stage 5 registry/API tests: pass.
- Combined plugin contract suites: pass.
- Backend Python compile check: pass.

## Known limitations

- Plugin status is process-local and resets at startup.
- Critical plugin classification is not yet configurable.
- Registry status does not yet expose runtime health checks for plugin-owned
  external connections.

## Follow-up work

- Stage 6: persistent folder and placement schema/API.
- Stage 7: replace the temporary frontend folder configuration with backend
  folder placement data.

## Acceptance criteria

- [x] Every current backend plugin is discovered through the manager.
- [x] Plugin status is available centrally.
- [x] Duplicate IDs and routes are rejected clearly.
- [x] Existing plugin routes and functionality remain compatible.
- [x] Shutdown uses retained plugin instances and preserves plugin save hooks.
