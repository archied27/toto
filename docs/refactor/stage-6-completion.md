# Stage 6 Completion Report

## Stage

Stage 6 — Backend folder and placement persistence

## Status

Complete

## Summary

- Added an idempotent numbered SQLite migration runner.
- Added persistent Library folders.
- Added persistent plugin placements across folders.
- Added persistent favourite and recently-opened plugin preferences.
- Added default folder and placement seeding.
- Added folder, placement, ordering, favourite, and recent-open APIs.
- Added validation for folder IDs, plugin IDs, duplicates, and unavailable plugins.
- Added non-destructive folder deletion behavior.

## Files added

- `src/backend/app/db/migrations.py`
- `src/backend/app/services/library/__init__.py`
- `src/backend/app/services/library/schemas.py`
- `src/backend/app/services/library/library_service.py`
- `src/backend/app/services/library/routes.py`
- `tests/test_library_persistence.py`
- `docs/refactor/stage-6-implementation.md`
- `docs/refactor/stage-6-completion.md`

## Files modified

- `src/backend/main.py`
- `docs/refactor/progress.md`
- `docs/refactor/decisions.md`

## Database/API changes

- Added `core_schema_migrations`.
- Added `library_folders`.
- Added `library_plugin_placements`.
- Added `library_plugin_preferences`.
- Added indexes for plugin and folder placement lookups.
- Added `/library/*` folder, placement, preference, and reorder routes.

## Behavior preserved

- Plugin domain tables and plugin business logic are unchanged.
- Existing plugin routes and plugin instances are unchanged.
- Non-empty folder deletion does not delete plugin data.
- Unavailable plugin placements remain removable.
- Companion Mode remains unchanged.

## Tests

- Persistence and API source-contract tests pass.
- Migration SQL executed successfully against in-memory SQLite.
- Plugin registry and persistence suites pass.

## Commands run

- `python -m unittest tests/test_library_persistence.py tests/test_plugin_registry.py tests/test_backend_plugin_api.py -v`: pass.
- `python -m compileall -q src/backend/app/db src/backend/app/services/library src/backend/main.py`: pass.
- SQLite migration execution: pass.

## Known limitations

- Folder and placement APIs are not yet consumed by the frontend.
- Frontend favourites and recents remain local until Stage 7 integration.
- No user/account ownership field is included because the current application
  has no user/account model.

## Follow-up work

- Stage 7: connect the frontend Library to backend folder and preference data.
- Replace static frontend folder configuration and localStorage preferences.

## Acceptance criteria

- [x] Existing installations migrate additively.
- [x] Default folders and placements seed once.
- [x] User changes persist across restarts.
- [x] Invalid references are rejected.
- [x] Non-empty folder deletion cannot delete plugin-owned data.
- [x] API tests cover persistence operations and invalid source shapes.
