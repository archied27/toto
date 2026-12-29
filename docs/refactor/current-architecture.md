# Toto Current Architecture

## Purpose

This is the Stage 0 repository audit for the Toto Life OS refactor. It describes
the implementation that exists now and deliberately does not propose or make
product-code changes.

## Entry points

- Backend: `src/backend/main.py`
  - Creates the event bus, app state, scheduler, background worker, WebSocket
    manager, SQLite manager, agent registry, and push-notification service.
  - Creates `DashboardService` and `PageService`.
  - Discovers and registers plugins through `PluginManager`.
  - Registers command, dashboard, pages, WebSocket, agent, notification, and
    static frontend routes.
- Frontend: `src/frontend/src/App.tsx`
  - Wraps the application in `WebSocketProvider`.
  - Reads backend page priorities through `usePages`.
  - Maps backend page IDs to React components through `pageRegistry`.
  - Uses `SwipeNavigator` for mobile page navigation and `DotsIndicator` for
    navigation controls.
  - Runs `CompanionMode` in landscape orientation.

## Backend plugin architecture

`app/schemas/base_plugin.py` defines `BasePlugin`:

- `setup(core)`
- `get_router()`
- `get_ws_events()`
- `get_command()`
- `get_name()`
- `load_state()`
- `save_state()`

`app/core/plugin_manager.py` recursively finds `app/plugins/*/plugin.py`,
instantiates the first class defined by each module, calls `setup`, mounts the
router at `/<plugin-name>`, forwards its WebSocket events, loads plugin state,
and registers its `BaseCommand` with `CommandRouter`.

`Core` is a dependency bundle containing the event bus, background worker,
scheduler, database manager, app state, agent registry, and push notifications.
Each plugin owns its controller, routes, schemas, command, domain tables, and
frontend manifest.

## Frontend plugin architecture

`src/frontend/src/plugins/types.ts` defines `PluginManifest`:

- Stable `id`
- Display `label`
- Lucide icon
- Full-page `page`
- Hero, small, wide, and companion widgets
- Optional command result renderers

`src/frontend/src/plugins/index.ts` is the only frontend plugin list. It imports
seven manifests: Tasks, Weather, Media, Web, Habits, Calendar, and Spotify.
`hooks/pageRegistry.ts` combines `DashboardPage` with plugin manifest pages.
There is no separate file-system discovery or backend-authoritative manifest
registry.

The current frontend plugin list and backend plugin discovery are maintained
separately. The backend list is filesystem-derived, while the frontend list is
TypeScript-imported.

## Routing and navigation

The frontend is currently a swipeable PWA-style application:

- Dashboard is always prepended by `usePages`.
- Backend `/pages` supplies plugin page IDs and priorities.
- `NavigationContext` owns the current page ID and navigation parameters.
- `SwipeNavigator` presents pages; `DotsIndicator` provides tap and swipe-up
  controls.
- The command bar opens with a tap or `?command=1`.
- The agent tools panel opens with swipe-up.
- Landscape orientation replaces the normal swipe shell with `CompanionMode`.

This is a plugin swipe navigator, not the target Home/Plan/Library/Toto shell.

## Dashboard and page services

`AppState` stores per-plugin slices and emits state changes to subscribers.
`PageService` ranks plugin page priorities and broadcasts `pages.changed`.
`DashboardService` ranks the top four plugin dashboard priorities into hero,
long, small-a, and small-b slots.

Plugin state classes use:

- `dashboard_priority`
- `page_priority`
- `base_priority`

These priorities mix UI visibility with live domain state. They are not folder
placements and do not currently represent stable UI taxonomy.

## State and API pattern

The frontend uses:

- `apiFetch` for same-origin HTTP requests.
- `/ws` with a React WebSocket context for live events.
- Hook-local state plus WebSocket event reload callbacks.
- No global state library.

Plugin pages call `/tasks`, `/weather`, `/media`, `/habits`, `/calendar`, and
`/spotify` routes. Push notification routes and `/agents` routes are core
routes.

## Database and migrations

`DBManager` is a small async SQLite wrapper over `aiosqlite`.

- Database default: `../data/toto.db` when running from `src/backend`.
- Docker override: `/app/data`.
- Existing plugin setup methods use `CREATE TABLE IF NOT EXISTS`.
- Spotify uses a startup `ALTER TABLE spotify_albums ADD COLUMN to_listen`.
- Tasks uses startup column checks and `ALTER TABLE` for its task schema.
- There is no Alembic or numbered migration system.

The existing `data/toto.db` contains plugin tables for calendar, habits, media,
notifications, Spotify, tasks, plus SQLite internal state. Existing setup
patterns preserve data but are not a formal, auditable migration framework.

## AI tool architecture

Plugin commands implement `BaseCommand` and expose `IntentSpec` values.
`IntentSpec` supplies:

- Stable tool name
- Display command name
- Description
- Intent type: `nav`, `read`, or `write`
- Slot Pydantic schema
- Examples
- Optional loading message
- Optional tool group

`IntentSimilarityModel` performs normal-mode intent matching. If confidence is
high, `Extractor` fills slots and calls the plugin directly. Low confidence
falls back to `GeneralLLM`.

The general LLM uses hierarchical discovery:

- Only `browse_tool_catalog` is initially exposed.
- Root folders are plugin sources and connected devices.
- Opening a source or group exposes only that folder's tool schemas.
- Plugin tools are grouped by `IntentSpec.group`.
- Nav intents are excluded from callable tool schemas.

Write intents and write-capable device capabilities require a user confirmation
token through `/command/confirm-write`. Read tools execute immediately.

## Agent communication

`AgentRegistry` tracks connected devices over `/agent/ws`.

- Devices authenticate with `AGENT_SHARED_SECRET`.
- Devices register display metadata and typed capabilities.
- The registry creates `device__<device_id>__<action>` tools.
- Dispatches have a timeout and stale/reconnected WebSocket cleanup.
- Device actions carry read/write/confirmation metadata.

The Windows media host agent is an existing external agent implementation.

## Event and notification foundations

The event bus supports plugin state and dashboard/page rerank events.
Registered plugin WebSocket events are forwarded by `WebSocketManager`.

Push notification support already exists with:

- VAPID subscription storage
- Subscribe/unsubscribe routes
- Direct send
- Scheduled notifications through APScheduler

## Current mobile and landscape experience

The PWA shell fills the viewport with safe-area padding. Portrait mode presents
the dashboard and plugin pages through horizontal swipe navigation. A dots
indicator is used for page switching and command/agent overlays. Landscape mode
uses `CompanionMode`, where plugin companion components are composed into a
split device/companion view.

The plugin pages remain full-screen domain applications. There is no dedicated
Home, Plan, Library, or Toto route at the shell level.

## Target mapping

The refactor should preserve and extend the following existing concepts:

| Target concept | Existing implementation | Stage 0 recommendation |
|---|---|---|
| Stable plugin contract | `BasePlugin` and frontend `PluginManifest` | Extend with explicit stable IDs and capability metadata, but preserve these abstractions |
| Plugin registry | Frontend manifest array plus backend filesystem discovery | Centralise frontend UI registration and add a backend read-only registry |
| Shared app shell | Swipe navigator and dashboard page | Introduce Home/Plan/Library/Toto navigation without rewriting plugin pages |
| Library and folders | No folder model | Add persistence later; frontend starts with defaults |
| Home aggregation | Dynamic dashboard slots | Add a deterministic Home service that aggregates existing domain state |
| Plan | Separate calendar, tasks, and habits pages | Build higher-level views over unchanged plugin domain data |
| Toto destination | Command bar and AgentToolsPanel | Promote the existing assistant surface to a first-class contextual destination |
| AI capabilities | `IntentSpec` plus hierarchical tool catalog | Keep hierarchical discovery, separate it from UI plugin metadata |
| Events | `EventBus` and plugin WebSocket forwarding | Stabilise typed event conventions and add activity records later |
| Notifications | Existing push/subscription service | Extend it for targeted and proactive notifications |
| Agents | `AgentRegistry` and `/agent/ws` | Preserve the existing protocol and confirmation gate |

## Main architectural mismatches

1. UI registration and backend discovery are independent registries.
2. The frontend page system uses backend priority IDs rather than a lifecycle
   and folder-aware plugin registry.
3. Dashboard priority is dynamic domain state and is also used to order pages.
4. Plugin data and UI metadata are not separated from capability discovery,
   though `IntentSpec.group` and the frontend manifest are distinct today.
5. Database setup is plugin-owned and startup-based, but there is no formal
   migration framework or migration history.
6. There is no folder placement persistence or default Library configuration.
7. The assistant has no current-page context contract yet.
8. Event names and payloads are mostly implicit strings and dictionaries.

