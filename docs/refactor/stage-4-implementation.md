# Stage 4 Implementation Note

## Existing files involved

- `src/frontend/src/App.tsx`
- `src/frontend/src/components/LibraryDestination.tsx`
- `src/frontend/src/components/BottomNavigation.tsx`
- `src/frontend/src/plugins/registry.ts`
- `src/frontend/src/plugins/types.ts`
- `src/frontend/src/components/PageShell.tsx`
- `src/frontend/src/dashboard/CompanionMode.tsx`

## Existing behaviour to preserve

- Existing plugin pages and routes remain available.
- Plugin registration and backend availability are unaffected by folder placement.
- The Web backend-only plugin remains excluded from Library navigation.
- Companion Mode remains unchanged.
- Existing plugin page components remain mounted through the central registry.

## Proposed implementation

- Add a static temporary Library folder configuration.
- Replace the Library swipe view with folder cards and plugin lists.
- Open plugin pages directly inside the shared `PageShell`.
- Add search, favourites, and recent plugin tracking in localStorage.
- Add empty-folder and plugin unavailable states.
- Add breadcrumb/back behavior from plugin page to Library.

## Compatibility

- Folder placement is presentation-only.
- IDs remain stable and independent of display names.
- The static folder source will be replaced by backend folder placement data in
  Stage 6/7.
