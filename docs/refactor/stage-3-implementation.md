# Stage 3 Implementation Note

## Existing files involved

- `src/frontend/src/App.tsx`
- `src/frontend/src/dashboard/CompanionMode.tsx`
- `src/frontend/src/dashboard/DashboardPage.tsx`
- `src/frontend/src/components/SwipeNavigator.tsx`
- `src/frontend/src/components/AgentToolsPanel.tsx`
- `src/frontend/src/components/CommandBar.tsx`
- `src/frontend/src/hooks/NavigationContext.tsx`

## Existing behaviour preserved

- Dashboard remains the Home overview.
- Existing plugin pages remain available through Library.
- Horizontal plugin-page navigation remains available.
- Command Bar and Agent Tools Panel remain overlays.
- Companion Mode remains active for landscape orientation.
- Safe-area insets remain in the app root and bottom navigation.
- Destination state uses hash and session storage.

## New shared shell

- `AppShell`: shared portrait layout.
- `BottomNavigation`: Home, Plan, Library, Toto.
- `PageShell`: shared header and content wrapper.
- `PlanDestination`: shell-compatible Plan overview.
- `LibraryDestination`: existing plugin swipe view under a shared shell.
- `TotoDestination`: assistant entry for command and tool surfaces.
- `SharedStates`: loading, empty, and error states.
