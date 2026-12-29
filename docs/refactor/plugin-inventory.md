# Toto Plugin Inventory

## Summary

The repository contains seven frontend/backend plugin identities:

1. Tasks
2. Weather
3. Media
4. Web
5. Habits
6. Calendar
7. Spotify

## Tasks

- Stable ID: `tasks`
- Backend: `src/backend/app/plugins/tasks/plugin.py`
- Frontend: `src/frontend/src/plugins/tasks/index.tsx`
- Frontend page: `TasksPage`
- Widgets: hero, small, wide, companion
- Command renderers: today, tomorrow, upcoming, date/date-range, overdue,
  list, label, completed-task, navigation, and add-task results
- Backend routes: 29 route registrations under `/tasks`
- AI intents: 17 declared; read/write/nav including task views, task creation,
  rescheduling, work sessions, and Pomodoro settings
- Storage: `tasks_labels`, `tasks_list`, `tasks_tasks`,
  `tasks_tasks_labels`, `tasks_tasks_lists`, `tasks_work_sessions`
- WebSocket: `tasks.state_updated`
- External dependencies: SQLite only
- Authentication: none
- Existing compatibility: startup code adds missing task columns

## Weather

- Stable ID: `weather`
- Backend: `src/backend/app/plugins/weather/plugin.py`
- Frontend: `src/frontend/src/plugins/weather/index.tsx`
- Frontend page: `WeatherPage`
- Widgets: no dashboard hero/small/wide widgets; weather companion component
- Command renderers: pollen, current weather, show-weather navigation,
  forecast date/range, and pollen forecast
- Backend routes: `/weather/update`, `/weather/current`
- AI intents: 6 declared; read/nav, including current weather, forecasts,
  pollen, and weather navigation
- Storage: weather state is not persisted
- WebSocket: `weather.updated`
- External dependencies: Open-Meteo/AQI style HTTP API
- Authentication: none indicated

## Media

- Stable ID: `media`
- Backend: `src/backend/app/plugins/media/plugin.py`
- Frontend: `src/frontend/src/plugins/media/index.tsx`
- Frontend page: `MediaPage`
- Widgets: currently-playing hero/companion, wide widget
- Command renderers: none
- Backend routes: 11 route registrations under `/media`
- AI intents: 4 declared; search/playback/read/write capabilities
- Storage: `media_items`, `media_sources`, `media_playback_sessions`,
  `media_progress`, `media_watchlist`
- WebSocket: `media.playing.updated`
- External dependencies: TMDB API, Movy stream URLs, MPV socket, device agents
- Authentication: TMDB key supplied by plugin state/data; device agent shared
  secret is handled by the core

## Web

- Stable ID: `web`
- Backend: `src/backend/app/plugins/web/plugin.py`
- Frontend: `src/frontend/src/plugins/web/index.tsx`
- Frontend page: backend-only placeholder component, so it has no normal plugin
  page
- Widgets: none
- Backend routes: none
- AI intents: 1 search/write-safe read capability
- Storage: none
- WebSocket: none
- External dependencies: `ddgs`
- Authentication: none

## Habits

- Stable ID: `habits`
- Backend: `src/backend/app/plugins/habits/plugin.py`
- Frontend: `src/frontend/src/plugins/habits/index.tsx`
- Frontend page: `HabitsPage`
- Widgets: hero, small, wide, companion
- Command renderers: show-habits navigation
- Backend routes: 15 route registrations under `/habits`
- AI intents: 6 declared; nav/read/write for create, complete, undo, review,
  pause, resume, and complete
- Storage: `habits_habits`, `habits_completions`
- WebSocket: `habits.state_updated`
- External dependencies: SQLite only
- Authentication: none

## Calendar

- Stable ID: `calendar`
- Backend: `src/backend/app/plugins/calendar/plugin.py`
- Frontend: `src/frontend/src/plugins/calendar/index.tsx`
- Frontend page: `CalendarPage`
- Widgets: hero, small, wide, companion
- Command renderers: show-calendar navigation
- Backend routes: 11 route registrations under `/calendar`
- AI intents: 4 declared; nav/read/write for show, list, and create/update style
  calendar actions
- Storage: `calendar_account`, `calendar_sources`, `calendar_events`,
  `calendar_sync_state`, `calendar_visibility`
- WebSocket: `calendar.state_updated`
- External dependencies: Google Calendar API
- Authentication: Google OAuth client ID, secret, and redirect URI

## Spotify

- Stable ID: `spotify`
- Backend: `src/backend/app/plugins/spotify/plugin.py`
- Frontend: `src/frontend/src/plugins/spotify/index.tsx`
- Frontend page: `SpotifyHeroInspiredPage`
- Widgets: hero, small, wide, companion
- Command renderers: none
- Backend routes: 29 route registrations under `/spotify`
- AI intents: 3 declared; nav/read/write playback
- Storage: `spotify_account`, `spotify_albums`, `spotify_cluster_names`,
  `spotify_album_tags`
- WebSocket events: refresh state is set in app state and dashboard reranks;
  no plugin-specific forwarded event is declared
- External dependencies: Spotify Web API and HDBSCAN clustering
- Authentication: Spotify OAuth client ID, secret, and redirect URI
- Existing compatibility: startup adds `spotify_albums.to_listen` if missing

## Core inventory

The refactor must also account for core capabilities not owned by plugins:

- Dashboard slots and reranking
- Page ordering
- Command routing and intent classification
- Hierarchical AI tool catalog
- WebSocket communication
- Push notifications
- Device-agent registration and dispatch
- Frontend command bar
- Frontend agent tools panel
- PWA service worker and mobile navigation

