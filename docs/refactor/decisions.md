# Toto Refactor Decisions

## Stage 0 decisions

- Do not rename or relocate plugin directories merely to satisfy the illustrative
  target architecture.
- Preserve `BasePlugin`, `BaseCommand`, `IntentSpec`, and `PluginManager`; these
  are the existing plugin seams.
- Preserve the existing frontend manifest format as the UI plugin contract
  initially and extend it rather than replacing it wholesale.
- Preserve plugin-owned SQLite tables and plugin business logic.
- Treat display names as labels, not identifiers.
- Do not introduce migrations or new architecture during Stage 0.
- Treat frontend lint and missing Python test dependencies as baseline
  conditions, not Stage 0 failures.
- Begin implementation with Stage 1 only after this audit is reviewed.

## Stage 1 decisions

- Manifest major version `1` is the initial stable format.
- The frontend keeps `label` as a compatibility alias; `name` is the target
  display-name field.
- Unknown manifest fields are ignored by validators; unsupported major
  manifest versions are rejected.
- React components and icon implementations remain frontend-only.
- Companion Mode is represented through optional dashboard metadata and remains
  independent of plugin navigation and capability availability.
- Existing plugin IDs and routes remain unchanged.

## Stage 2 decisions

- Frontend plugin definitions are registered once through `pluginRegistry`.
- The registry owns lookup operations for pages, navigation metadata, widgets,
  commands, and icons.
- Backend metadata is never used as executable frontend code.
- Unknown or missing plugin pages render a controlled unavailable state.
- Existing direct plugin routes remain plugin-ID paths.
- Companion and dashboard widget resolution continue to use the central registry.

## Stage 3 decisions

- Top-level destinations are Home, Plan, Library, and Toto.
- Home owns the existing dashboard page.
- Library owns the existing plugin-page swipe navigator during this stage.
- Plan is a shell-compatible destination; unified aggregation begins later.
- Toto promotes the existing command and agent-tool surfaces into a destination.
- Landscape orientation continues to use Companion Mode.
- Plugin pages do not add duplicate bottom navigation.
- Destination state uses hash and session storage for normal transitions.

## Stage 4 decisions

- Stage 4 folder placement is a frontend static temporary source.
- Folder placement does not affect plugin registration or backend capabilities.
- Favourites and recent plugins use localStorage.
- Opening a plugin renders its existing registered page directly inside the
  shared shell.
- Library plugin links use `#library/<plugin-id>` hash state.

## Stage 5 decisions

- `PluginRegistry` is the in-memory source of plugin instances and lifecycle
  status.
- Optional plugin startup failures mark only that plugin degraded or errored;
  unrelated plugins continue initializing.
- Routes are mounted once and plugin shutdown saves state through the retained
  instance, not by reloading the plugin.
- `/plugins` and `/plugins/{plugin_id}` expose read-only registry metadata.

## Stage 6 decisions

- Library folders and placements use core SQLite tables.
- Default folders and placements are seeded once, only when no folders exist.
- Deleting a non-empty folder is rejected; placements must be moved or removed
  first.
- A plugin may appear in multiple folders through composite placement keys.
- Saved placements for unavailable plugins remain removable.
- Favourites and recent opens use core plugin preference records.
