# Stage 2 Implementation Note

## Existing files involved

- `src/frontend/src/plugins/index.ts`
- `src/frontend/src/plugins/types.ts`
- `src/frontend/src/plugins/contracts.ts`
- `src/frontend/src/hooks/pageRegistry.ts`
- `src/frontend/src/hooks/useCommandRegistry.ts`
- `src/frontend/src/dashboard/DashboardPage.tsx`
- `src/frontend/src/dashboard/CompanionMode.tsx`
- `src/frontend/src/components/StreamingLLMResponse.tsx`
- `src/frontend/src/App.tsx`

## Existing behaviour to preserve

- The seven existing plugin manifests and direct plugin routes remain unchanged.
- `/tasks`, `/weather`, `/media`, `/habits`, `/calendar`, and `/spotify`
  continue to work as page IDs.
- `/web` remains backend-only and navigable metadata is disabled.
- Dashboard widgets use the existing hero, wide, small, and companion fields.
- Companion Mode continues to prefer companion widgets and fall back to hero.
- Command result renderers continue to resolve by action name.

## Proposed files

Add:

- `src/frontend/src/plugins/registry.ts`
- `src/frontend/src/components/PluginPageUnavailable.tsx`
- `tests/test_frontend_plugin_registry.py` or source-contract checks where no
  browser test runner is available

Modify:

- `plugins/index.ts`
- `hooks/pageRegistry.ts`
- `hooks/useCommandRegistry.ts`
- `dashboard/DashboardPage.tsx`
- `dashboard/CompanionMode.tsx`
- `components/StreamingLLMResponse.tsx`
- `App.tsx`

## Migration and compatibility

- Existing plugin arrays and direct imports are replaced by registry lookups.
- Existing route strings remain plugin IDs.
- Invalid routes return a controlled unavailable state instead of a blank/crash.
- Duplicate IDs fail during registry construction rather than silently replacing
  a plugin.
- Backend metadata is never treated as executable frontend code.
