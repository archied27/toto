# Toto

Toto is a local-first personal assistant and media dashboard. A FastAPI backend discovers self-contained plugins and coordinates commands, device agents, and live state. A React + TypeScript web app brings those capabilities together in a dashboard, plugin pages, and a streaming command bar.

## Demo

https://github.com/user-attachments/assets/f59e0a4d-efef-4b83-98f6-47815adaca0b

## What Toto Does

- **One assistant across plugins and devices.** Ask about tasks, weather, habits, calendar events, media, Spotify, or current information from the web. The general LLM can combine results from multiple tools in one response.
- **A two-stage command path.** A classifier routes clear plugin requests to typed intent handlers and a local slot extractor. Uncertain requests, or requests made with the command bar's LLM mode enabled, go to the general LLM with tools.
- **Streaming and controlled writes.** Answers and tool progress stream into the UI. Plugin writes pause for user confirmation before they run; connected-device tools can also declare that confirmation is required.
- **Connected device agents.** A WebSocket agent protocol lets connected devices publish their available capabilities as live LLM tools. Toto includes a laptop agent; other clients can use the same protocol.
- **A local-first data store.** Plugin data is kept in plugin-owned SQLite tables in Toto's local database. Integrations such as Google Calendar, Spotify, and the configured general LLM still communicate with their respective services.
- **Live dashboard state.** Backend state and plugin events are broadcast to connected browsers over WebSockets.
- **Deterministic dates.** The LLM copies date phrases from a request; backend date parsing resolves them. Calendar arithmetic is not delegated to the model.
- **Focus notifications.** Task focus timers can send browser push notifications when a focus period transitions to a break and when a break ends.

## Assistant And Tool System

The command bar has two paths, both handled by the backend's `CommandRouter`:

1. In normal mode, an intent classifier compares a request with plugin examples. A confident match uses that plugin's typed slot schema and handler. The local extractor fills structured fields such as task title or date phrase.
2. A request the classifier is unsure about falls through to the general LLM. The command bar's explicit LLM mode goes directly there.

The general LLM can answer questions and call read or write tools provided by plugins and currently connected agents. Tools return results to the model, which can use them to answer or make a subsequent tool call. The streaming loop allows up to five rounds of tool calls. Web search is available for current information; the assistant is prompted to use live tool results and include a concise source summary.

Tool definitions come from the same `IntentSpec` declarations used for plugin commands. That keeps intent names, descriptions, argument schemas, and write behavior aligned across classification, extraction, tool calling, and the UI. Navigation intents stay in the frontend rather than being exposed as LLM tools.

Read tools run immediately. A plugin intent declared as a write pauses the stream and opens a confirmation dialog; only an affirmative response executes it. A declined or timed-out write is not run, and the model is told it was declined. Tool progress, returned results, and the streamed answer appear together in the command interface.

See [LLM architecture](docs/architecture/llm.md) for the routing and streaming details.

## Device Agents

Agents connect outbound to the backend at `/agent/ws`, which works for devices that cannot accept inbound connections. On registration, an agent reports its device identity and capability definitions, including descriptions and JSON parameter schemas. Toto exposes connected capabilities as namespaced tools such as `device__laptop__get_volume`; the available device tools are refreshed as agents connect and disconnect. Dispatches are correlated to their originating requests and return through the agent's WebSocket.

Agent tools participate in the same LLM tool loop as plugin tools. Capabilities that set `requires_confirmation` or the legacy `write` flag use the command bar's write-confirmation flow. The `/agents` endpoint and Agent Tools panel show connected devices and provide a form for invoking their tools directly.

The included [laptop agent](src/agents/laptop-agent.py) currently exposes capabilities for:

- Inspecting open Hyprland windows, and closing a selected window with confirmation.
- Reading and setting system volume.
- Running configured laptop routines from `src/agents/scripts/`.
- Opening a URL in Firefox and locking the screen.
- Listing and refreshing its media library, playing media, and controlling playback including pause, seek, volume, fullscreen, and stop.
- Opening supported browser media streams through the browser bridge.

The laptop agent is intended for its configured Linux desktop environment. Agent connections require `AGENT_SHARED_SECRET` to be set on the backend and client. Set `TOTO_BACKEND_URL` on the agent to the backend's `wss://.../agent/ws` or `ws://.../agent/ws` address. The agent implementation and protocol live in `src/agents/` and `src/backend/app/core/agent_registry.py`.

With the backend dependencies installed and `AGENT_SHARED_SECRET` configured in `src/backend/.env`, start the included agent from the repository root with:

```sh
python src/agents/laptop-agent.py
```

## Plugins

- **Tasks:** Organize work into lists and labels; add, schedule, reschedule, and review tasks by date, status, list, or label. Focus timers track work sessions, short and long breaks, and focus statistics.
- **Weather:** View current conditions and forecasts by date or range, including precipitation, UV, and pollen information.
- **Media:** Search movies and series, see continue-watching items, and play or control media on connected agents. The laptop agent supports local-library playback and supported browser streams.
- **Web:** Search the web for current information. Search results are returned to the assistant as tool data for a grounded response.
- **Habits:** Create recurring habits, record or undo completions, review streaks and progress, and pause, resume, or complete a habit.
- **Calendar:** Browse day and week views, connect Google Calendar, and synchronize calendar events. The assistant can read upcoming events from the connected calendar.
- **Spotify:** View current playback and control play, pause, next, and previous track. The plugin also includes saved-album clusters in its page.

Plugins own their backend routes, command handlers, state, and SQLite tables. Frontend manifests register each plugin's page, dashboard widgets, icon, and command-result renderers.

## Getting Started

The full-stack launcher starts the frontend and backend in side-by-side tmux panes:

```sh
./start.sh
```

The launcher expects the development environment and TLS certificates referenced by `start.sh` and `src/frontend/vite.config.ts` to be present. To run the frontend independently:

```sh
cd src/frontend
npm ci
npm run dev
```

Frontend checks:

```sh
npm run build
npm run lint
```

The backend reads configuration from `src/backend/.env`. Python dependencies are listed in `src/backend/requirements.txt`; additional environment notes are in [CLAUDE.md](CLAUDE.md#environment).

## Integrations

### Spotify

Create an app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard), register the exact redirect URI `http://localhost:8000/spotify/oauth/callback`, and add these values to `src/backend/.env`:

```env
SPOTIFY_CLIENT_ID=your_client_id
SPOTIFY_CLIENT_SECRET=your_client_secret
SPOTIFY_REDIRECT_URI=http://localhost:8000/spotify/oauth/callback
```

Playback control requires an active Spotify playback device and Spotify Premium.

### Google Calendar

Configure Google Calendar OAuth in Google Cloud and set `GOOGLE_CALENDAR_CLIENT_ID`, `GOOGLE_CALENDAR_CLIENT_SECRET`, and `GOOGLE_CALENDAR_REDIRECT_URI` in `src/backend/.env`. Connect the account from Toto's calendar page. Synced calendar data is cached in Toto's local database.

### General LLM

The general LLM uses OmniRoute through its OpenAI-compatible API for fallback reasoning and tool calls. Unlike the local extractor, those requests are sent to the configured provider. Set `OMNIROUTE_BASE_URL` and `OMNIROUTE_API_KEY` in the backend environment; the model is selected in backend code. Do not enable LLM mode with sensitive prompts unless the configured provider is appropriate for that data.

## Project Map

```text
src/backend/   FastAPI app, shared services, and backend plugins
src/frontend/  React app, shared components, and frontend plugins
src/agents/    Device-agent clients, browser bridge, and laptop routines
docs/          Architecture notes, plans, plugin docs, and archived notes
tests/         Automated tests
```

See the [documentation index](docs/README.md) for maintained docs and [LLM architecture](docs/architecture/llm.md) for more detail on commands and tool calls. [CLAUDE.md](CLAUDE.md) describes the project structure and development conventions.