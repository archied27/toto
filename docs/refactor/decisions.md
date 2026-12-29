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
