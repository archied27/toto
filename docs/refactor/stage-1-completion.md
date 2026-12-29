# Stage 1 Completion Report

## Stage

Stage 1 — Define stable contracts and identifiers

## Status

Complete

## Summary

- Added stable plugin manifest contracts for frontend and backend metadata.
- Established version `1` and forward-compatible unknown-field handling.
- Added stable ID validation for plugin, capability, widget, event, folder, and
  API resource IDs.
- Added names, descriptions, versions, navigation, dashboard, and capability
  metadata to all seven frontend plugin manifests.
- Preserved Companion Mode as explicit optional companion widget metadata.
- Added backend serializable manifest derivation and plugin-manager manifest
  collection.
- Defined the API error response convention.
- Added contract documentation and focused unit tests.

## Files added

- `src/frontend/src/plugins/contracts.ts`
- `src/backend/app/schemas/plugin_contract.py`
- `tests/test_plugin_contract.py`
- `docs/refactor/stable-identifiers.md`
- `docs/refactor/stage-1-implementation.md`
- `docs/refactor/stage-1-completion.md`

## Files modified

- `src/frontend/src/plugins/types.ts`
- `src/frontend/src/plugins/index.ts`
- `src/frontend/src/plugins/tasks/index.tsx`
- `src/frontend/src/plugins/weather/index.tsx`
- `src/frontend/src/plugins/media/index.tsx`
- `src/frontend/src/plugins/web/index.tsx`
- `src/frontend/src/plugins/habits/index.tsx`
- `src/frontend/src/plugins/calendar/index.tsx`
- `src/frontend/src/plugins/spotify/index.tsx`
- `src/backend/app/schemas/base_plugin.py`
- `src/backend/app/core/plugin_manager.py`
- `docs/refactor/progress.md`
- `docs/refactor/decisions.md`

## Database/API changes

- No database schema changes.
- No public API route changes.
- `PluginManager` now retains validated serializable plugin manifests for later
  registry APIs.

## Behaviour preserved

- Existing plugin IDs and frontend page IDs are unchanged.
- Existing plugin pages and executable widgets are unchanged.
- Existing backend routes and plugin commands are unchanged.
- Landscape Companion Mode remains available.
- Companion widgets prefer `widgets.companion` and fall back to `widgets.hero`.
- Web remains a backend-only capability with navigation and Companion Mode
  disabled.
- Existing write-confirmation and AI tool routing behavior is unchanged.

## Tests added

- Valid existing plugin IDs.
- Optional manifest metadata and unknown-field compatibility.
- Unsupported manifest major version rejection.
- Invalid plugin ID rejection.
- Capability, widget, event, folder, and API resource ID validation.
- Stable API error shape.
- Web manifest navigation and companion defaults.

## Commands run and results

- `python -m unittest tests/test_plugin_contract.py -v`: pass, 7 tests.
- `npm run build` in `src/frontend`: pass.
- Frontend build reports the existing large-chunk warning.

## Known limitations

- Frontend manifests are not yet centrally discovered or normalized at runtime.
- Backend does not expose a plugin-manifest API yet.
- Existing API routes do not yet use the new `ApiError` shape.
- Database migration tooling is still absent.
- `label` remains as a compatibility field until a later Stage 2/registry pass.

## Follow-up work

- Stage 2: centralize frontend plugin registration and centralize manifest
  normalization.
- Stage 3: introduce the shared Life OS application shell.
- Stage 4: implement Library navigation and folders while retaining Companion
  Mode.

## Acceptance criteria

- [x] Stable identifiers are documented.
- [x] A shared manifest contract exists for frontend and backend metadata.
- [x] Existing plugins can be represented without losing current metadata.
- [x] Contract validation tests exist.
