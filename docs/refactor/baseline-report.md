# Stage 0 Baseline Report

## Repository state

At audit time, the worktree contains unrelated pre-existing modifications and
the untracked Life OS specification. Stage 0 did not modify product code or
revert these changes.

## Commands run

### Frontend build

Command:

```bash
cd src/frontend
npm run build
```

Result: PASS

- TypeScript build passed.
- Vite production build passed.
- PWA service worker build passed.
- One bundle-size warning was reported for a chunk above 500 kB.

### Frontend lint

Command:

```bash
cd src/frontend
npm run lint
```

Result: FAIL with existing lint violations

Observed categories include:

- React hook set-state-in-effect violations
- React hook dependency warnings
- Static/dynamic component lint violations
- `any` usage violations
- Fast-refresh export violations
- One hook immutability/declaration issue

Representative locations include `App.tsx`, `DashboardPage.tsx`,
`NavigationContext.tsx`, `AgentToolsPanel.tsx`, `useWebSocket.ts`,
`useWebSocketEvent.ts`, `useCommandBar.tsx`, and plugin page files.

This lint baseline is to be tracked separately from future refactor failures.

### Backend tests through pytest

Command:

```bash
python -m pytest -q
```

Result: NOT RUN because `pytest` is not installed in the available Python
environment.

### Backend unittest suite

Command:

```bash
python -m unittest discover -s tests -p "test_*.py" -v
```

Result: 10 PASS, 5 ERROR

Passing suites:

- 2 media continue-watching tests
- 8 tool-catalog tests

Errors:

- 2 host-agent tests fail because `websockets` is missing.
- 3 media-controller tests fail because `apscheduler` is missing.

These 5 errors are baseline environment/dependency failures in the available
Python runtime, not failures introduced by Stage 0.

## Existing database

`data/toto.db` contains tables for:

- Calendar: account, events, sources, sync state, visibility
- Habits: habits and completions
- Media: items, sources, playback sessions, progress, watchlist
- Notifications: push subscriptions
- Spotify: account, albums, cluster names, album tags
- Tasks: labels, lists, tasks, list/label joins, work sessions

No formal migration history is present. Plugin setup creates tables and some
plugins use startup `ALTER TABLE` operations.

## UI baseline

- Portrait mobile PWA with horizontal swipe navigation
- Dashboard prepended before backend-ranked plugin pages
- Dots indicator for navigation and command/agent overlay controls
- Command bar available by tap or `?command=1`
- Agent tools panel available by swipe-up
- Landscape companion mode
- Dedicated plugin pages remain full-screen and separate
- No top-level Home, Plan, Library, or Toto destinations

## Risks

1. Frontend plugin manifests and backend filesystem discovery can drift.
2. `page_priority` and `dashboard_priority` mix live domain state with UI
   navigation priority.
3. Startup schema changes are not versioned and are hard to audit.
4. Command and tool contracts use display names in some legacy paths even where
   stable IDs are available.
5. Frontend lint is already red and must not be mistaken for a Stage 0
   regression.
6. Backend tests require the project/runtime dependencies to be available in
   the test environment.
7. OAuth and agent secrets remain environment configuration concerns.
8. Existing user data must be preserved during any later migration.

## Stage 0 acceptance

- [x] Repository structure inspected
- [x] Backend and frontend plugin contracts identified
- [x] All seven plugins accounted for
- [x] Dashboard, routing, state, database, AI, and agent paths documented
- [x] Frontend build run
- [x] Frontend lint run
- [x] Test status recorded
- [x] Existing database compatibility constraints identified
- [x] Architecture mismatches and risks documented
- [ ] Runtime screenshots captured

No product code was changed. The only remaining Stage 0 limitation is that
screenshots were not captured; a concise description of the current navigation
and plugin experience is provided instead.

