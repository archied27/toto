# Stable IDs and Contracts

## Manifest version

- The initial manifest version is `1`.
- A future compatible release may use `1.x`.
- Major versions other than `1` are unsupported and must be rejected.
- Unknown manifest fields are ignored for forward compatibility.
- Optional metadata must be omitted or represented with its explicit default,
  never inferred from a display name.

## Plugin IDs

Plugin IDs are lowercase and use hyphens for multiword names:

- `tasks`
- `weather`
- `media`
- `web`
- `habits`
- `calendar`
- `spotify`

Rules:

- Never use display names as primary IDs.
- Never expose filesystem paths.
- Plugin IDs must remain stable across UI language changes.

## Capability IDs

Capability IDs are namespaced by plugin:

```text
<plugin-id>.<capability-name>
```

Examples:

- `tasks.add_task`
- `spotify.now_playing`
- `calendar.create_event`
- `weather.forecast_for_date`

Capability names use lowercase letters, digits, hyphens, or underscores after
the dot.

## Widget IDs

Widget IDs use the same namespace pattern:

```text
<plugin-id>.<widget-slot>
```

Examples:

- `tasks.hero`
- `tasks.companion`
- `weather.companion`
- `spotify.wide`

Backend metadata describes which widgets exist but does not contain React
components or frontend implementation details.

## Event types

Events use dot namespacing:

```text
<plugin-or-core-id>.<event-name>
```

Examples:

- `tasks.state_updated`
- `calendar.state_updated`
- `spotify.playback_changed`
- `pages.changed`
- `dashboard.changed`

Event payloads should be typed before becoming public APIs, while preserving
current payload compatibility during incremental stages.

## Folder IDs

User-visible folder IDs use lowercase, hyphen, or underscore text. Default
folder IDs are:

- `productivity`
- `entertainment`
- `environment`
- `knowledge`
- `home`

Names can change without changing IDs. Custom folders must use stable generated
IDs later rather than display names.

## API resource IDs

API resource IDs use slash-separated lowercase path segments:

- `tasks`
- `tasks/tasks`
- `calendar/events`
- `spotify/playback`

Actual FastAPI route URLs remain separate from stable domain IDs. The resource
ID convention helps future registries and clients avoid display-name coupling.

## Companion Mode

Companion Mode is preserved as an optional plugin/dashboard capability:

- `dashboard.enabled`
- `dashboard.widgetIds`
- `dashboard.companionEnabled`

Landscape mode remains a shell behavior, not a plugin-specific route.
`CompanionMode` may prefer `widgets.companion` and fall back to
`widgets.hero`. Plugins such as Web may disable Companion Mode while retaining
their AI capability.

## API error convention

New Life OS APIs should return:

```json
{
  "code": "resource_not_found",
  "message": "The requested resource was not found.",
  "status": 404,
  "details": {}
}
```

Existing routes are preserved unless a later stage migrates them. The `details`
field is optional. Codes use snake_case and remain stable; HTTP status and
human-readable messages do not replace the code.
