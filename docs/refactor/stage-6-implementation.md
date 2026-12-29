# Stage 6 Implementation Note

## Existing files involved

- `src/backend/app/db/manager.py`
- `src/backend/app/core/plugin_manager.py`
- `src/backend/main.py`

## Existing behavior preserved

- Plugin-owned tables remain plugin-owned.
- Plugin instances and routes remain unchanged.
- Existing plugin startup and shutdown behavior remains in place.
- Companion Mode and frontend plugin organization are unaffected.

## Added persistence

- `core_schema_migrations`
- `library_folders`
- `library_plugin_placements`
- `library_plugin_preferences`

The migration is additive and idempotent. Default folders are seeded only when
the folder table is empty. User renames, deletions, ordering, placements, and
preferences are not overwritten by later startups.
