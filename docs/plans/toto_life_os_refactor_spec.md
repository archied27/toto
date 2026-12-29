g# Toto Life OS Refactor --- Agent Implementation Specification

**Document type:** Engineering implementation plan\
**Status:** Proposed target architecture\
**Primary objective:** Evolve Toto from a plugin-centric assistant into
a cohesive, extensible Life OS without discarding the existing working
plugin architecture.\
**Implementation approach:** Incremental, staged refactor. Preserve
existing behaviour unless a stage explicitly changes it.

------------------------------------------------------------------------

## 0. Instructions for implementation agents

This document is the source of truth for the refactor plan. Implement it
in small, reviewable stages. Do not attempt the entire refactor in one
change.

### 0.1 Before changing code

At the beginning of each stage:

1.  Inspect the current repository and identify the actual
    implementation corresponding to the concepts in this document.
2.  Read the existing plugin base classes, plugin registration/startup
    flow, frontend plugin metadata, routing, API clients, database
    migrations, authentication/agent communication, and AI
    tool-discovery/execution code relevant to the stage.
3.  Write a short implementation note describing:
    -   Existing files and classes involved.
    -   Existing behaviour that must be preserved.
    -   Proposed files to add or modify.
    -   Any mismatch between this specification and the current
        codebase.
    -   Migration, compatibility, and testing implications.
4.  Prefer extending existing abstractions over creating parallel
    systems.
5.  Do not rename or relocate large parts of the repository merely to
    match the illustrative directory structures in this document.

### 0.2 Non-negotiable engineering rules

-   Preserve current working functionality unless a stage explicitly
    changes it.
-   Do not rewrite plugin business logic as part of infrastructure work.
-   Do not introduce microservices, Kafka, Redis, Kubernetes, or
    distributed infrastructure without a demonstrated requirement.
-   Keep the backend independent of React, the PWA, and any particular
    frontend.
-   Keep plugin UI organisation separate from AI capability discovery.
-   Plugins own their domain data. Core services coordinate and
    aggregate; they must not silently take ownership of plugin data.
-   Use stable machine identifiers. Never use display names as primary
    identifiers.
-   Validate all client-supplied IDs, actions, and context on the
    backend.
-   Treat AI-generated actions as untrusted proposals until validated
    and authorised.
-   Keep write operations subject to the existing confirmation rules. Do
    not weaken confirmation requirements.
-   Add migrations for persistent schema changes. Do not rely on
    destructive startup-time schema recreation.
-   Make migrations safe for existing installations and preserve user
    data.
-   Use typed schemas and explicit API contracts.
-   Add tests for new behaviour and regression tests for existing
    behaviour.
-   Avoid broad exception swallowing. Errors should be observable and
    actionable.
-   Avoid duplicate sources of truth for plugin metadata, folder
    placement, settings, and capabilities.
-   Do not build speculative abstractions merely because they might be
    useful someday.
-   Keep each stage independently reviewable and, where possible,
    independently deployable.

### 0.3 How to interpret examples

Code, JSON, route names, and directory layouts below are illustrative.
The agent must adapt them to the repository's existing language,
framework, naming conventions, and database layer.

Where this document says "must", treat it as a requirement. Where it
says "should", follow it unless repository constraints provide a clear
reason not to. Where it says "future", do not implement it during the
current refactor unless a later explicit task requests it.

------------------------------------------------------------------------

# 1. Product vision and target user experience

Toto should feel like one coherent personal operating system, not a
dashboard containing unrelated plugin applications.

The target top-level navigation is:

1.  **Home** --- a useful overview of the user's day and life.
2.  **Plan** --- the unified place for calendar, tasks, habits, and
    eventually a timeline.
3.  **Library** --- access to existing plugin pages, organised into
    folders.
4.  **Toto** --- the assistant, available as a first-class destination
    and contextual interaction layer.

The exact labels and icons can be adjusted during design, but the
responsibilities should remain distinct.

## 1.1 Home

Home is an overview, not a replacement for the detailed plugin pages.

It should eventually show relevant information such as:

-   Today's date and a concise greeting.
-   Upcoming calendar events.
-   Tasks due or marked as priorities.
-   Habit progress.
-   Active projects or areas requiring attention.
-   Relevant Toto insights and suggestions.
-   A small selection of plugin widgets.

Home should not become a wall of every available data point. It should
prioritise what is relevant now.

Initial implementation should use deterministic, understandable
aggregation. AI-generated insights can be added in a later stage.

## 1.2 Plan

Plan combines the user's time and commitments.

It should provide a unified entry point for:

-   Calendar events.
-   Tasks.
-   Habits.
-   Daily and weekly views.
-   Eventually, a unified timeline.

The existing Calendar, Tasks, and Habits plugin pages may remain
accessible through Library. Plan is a cohesive higher-level interface
over their data and functionality; it must not create duplicate task,
habit, or event records.

A task, habit, and calendar event remain distinct domain concepts:

-   **Task:** Something that needs to be done. It may have a due date,
    scheduled time, project, status, or priority.
-   **Habit:** A recurring behaviour with its own completion history and
    schedule.
-   **Calendar event:** Something occupying or representing a period of
    time.

Do not collapse these into one generic record.

## 1.3 Library and folders

Library contains the existing plugin pages, organised into user-visible
folders.

Illustrative default structure:

-   Productivity
    -   Tasks
    -   Habits
    -   Calendar
-   Entertainment
    -   Spotify
    -   Media
-   Environment
    -   Weather
-   Knowledge
    -   Obsidian (future)
-   Home
    -   Smart Home (future)
    -   Plants (future)

The folder names and grouping are defaults, not hard-coded product
rules.

Library requirements:

-   Show folders and their contained plugins.
-   Open a folder to see its plugins.
-   Open a plugin to access its existing dedicated page.
-   Support favourites and recently opened plugins.
-   Support search.
-   Eventually support custom folders, renaming, ordering, and plugin
    placement.
-   A plugin may appear in more than one folder without being duplicated
    or instantiated more than once.
-   Plugin folder placement must not affect backend functionality, AI
    tool discovery, permissions, or capability availability.

## 1.4 Toto assistant

Toto is the conversational and action-taking layer across the whole
application.

It should eventually:

-   Discover and use capabilities from any plugin.
-   Understand the current frontend page and selected item when
    relevant.
-   Present structured, interactive results where appropriate.
-   Propose changes and obtain confirmation for writes.
-   Explain actions and failures.
-   Use relevant context without indiscriminately loading all available
    data.

The assistant must not require the user to navigate to a plugin before
using its capabilities.

## 1.5 Product design principles

1.  **One application, many capabilities.** Plugins should feel like
    parts of Toto.
2.  **Direct manipulation remains available.** Users should not need to
    chat with an AI to perform simple actions.
3.  **AI augments interfaces.** It should not replace predictable,
    conventional UI.
4.  **Context is useful but bounded.** The assistant can know the
    current page and selection, but backend validation remains
    authoritative.
5.  **Progressive disclosure.** Keep the main navigation small; reveal
    specialised functionality inside Library folders and plugin pages.
6.  **Consistency without uniformity.** Plugin pages share layout and
    interaction patterns but retain domain-specific interfaces.
7.  **User control.** Suggestions can be dismissed; layouts and
    organisation should be customisable.
8.  **Trust and transparency.** Show what Toto is doing, what it
    changed, and when confirmation is needed.

------------------------------------------------------------------------

# 2. Target architecture

The target is a **core-centric platform with modular plugins**, not a
microservice architecture.

## 2.1 Logical backend architecture

``` text
Backend
├── Core
│   ├── Plugin lifecycle and registry
│   ├── Folder and placement service
│   ├── Settings
│   ├── Dashboard aggregation
│   ├── Notifications
│   ├── Event bus
│   ├── Activity recording
│   └── Search orchestration
├── Intelligence
│   ├── LLM routing
│   ├── Capability registry
│   ├── Hierarchical tool discovery
│   ├── Tool execution and validation
│   ├── Context builder
│   ├── Conversation state
│   ├── Memory integration
│   └── Proactive engine (later)
├── Plugins
│   ├── Calendar
│   ├── Habits
│   ├── Media
│   ├── Spotify
│   ├── Tasks
│   └── Weather
├── Agents
│   └── Existing laptop/device agents
└── API
    ├── Core API
    ├── Dashboard API
    ├── AI API
    └── Plugin APIs
```

This is a logical separation. It does not require every directory or
service to be created immediately.

## 2.2 Logical frontend architecture

``` text
Frontend
├── App shell
│   ├── Router
│   ├── Navigation
│   ├── Global state/providers
│   └── Plugin host
├── Core UI
│   ├── Plugin registry client
│   ├── Library and folders
│   ├── Search
│   ├── Notifications
│   └── Shared design system
├── Pages
│   ├── Home
│   ├── Plan
│   ├── Library
│   └── Toto
├── Plugin pages
│   ├── Calendar
│   ├── Habits
│   ├── Media
│   ├── Spotify
│   ├── Tasks
│   └── Weather
└── Shared services
    ├── API client
    ├── Query/cache layer
    ├── Navigation/context
    └── Realtime/event handling (if supported)
```

The current frontend may use a different structure. Preserve its
conventions where sensible.

## 2.3 Three registries with separate responsibilities

Do not conflate these:

  -----------------------------------------------------------------------
  Registry                Responsibility          Consumer
  ----------------------- ----------------------- -----------------------
  Plugin registry         Which plugins exist and Core, frontend,
                          their                   administration
                          lifecycle/metadata      

  UI registry             Which pages, widgets,   Frontend
                          and UI contributions    
                          exist                   

  Capability registry     Which operations and    AI and backend services
                          information             
                          capabilities are        
                          available               
  -----------------------------------------------------------------------

They can be populated from plugin definitions, but they are not
interchangeable.

A folder is a user-facing organisation concept. A capability category is
an AI discovery concept. They may have different names and groupings.

------------------------------------------------------------------------

# 3. Core domain concepts and ownership

Establish clear ownership before adding cross-plugin features.

  -----------------------------------------------------------------------
  Concept                             Owner
  ----------------------------------- -----------------------------------
  Plugin identity and lifecycle       Core Plugin Manager

  Plugin metadata                     Plugin definition/manifest,
                                      surfaced by Core

  Folder definitions                  Core

  Plugin-to-folder placements         Core user preferences

  Task records                        Tasks plugin

  Habit records and completions       Habits plugin

  Calendar events                     Calendar plugin/provider
                                      integration

  Spotify playback/library data       Spotify plugin/provider

  Media catalogue and playback        Media plugin
  integration                         

  Weather data                        Weather plugin

  Cross-plugin activities             Core Activity Manager, based on
                                      selected events

  Cross-plugin suggestions            Core/Intelligence

  AI conversations                    Existing conversation subsystem, or
                                      Intelligence if already present

  AI tools and capability metadata    Capability registry, sourced from
                                      plugins

  User interface state                Frontend; persist only where
                                      required
  -----------------------------------------------------------------------

Core services may query plugin service interfaces or consume published
events. They must not write directly into another plugin's tables.

------------------------------------------------------------------------

# 4. Stage-by-stage implementation plan

The stages are deliberately small. Complete the acceptance criteria for
a stage before starting the next one. A stage may be split into smaller
pull requests if the repository is large.

## Stage 0 --- Repository audit and baseline

**Goal:** Understand the existing implementation and establish a safe
baseline.

### Tasks

1.  Inspect the repository structure.
2.  Identify:
    -   Backend application entry point.
    -   Plugin base class and plugin registration.
    -   Plugin startup and shutdown.
    -   Existing plugin metadata format.
    -   Plugin API/router registration.
    -   Frontend plugin entry points and metadata.
    -   Frontend routing and navigation.
    -   Dashboard/widget implementation.
    -   API client and state/query management.
    -   Database setup and migration strategy.
    -   AI tool discovery and execution.
    -   Agent communication and write-confirmation flow.
3.  Map each existing plugin's:
    -   ID.
    -   Display name.
    -   Frontend page.
    -   Backend implementation.
    -   API routes.
    -   Tools/capabilities.
    -   Widgets.
    -   External dependencies and authentication.
4.  Run the existing tests, linting, type checks, and build.
5.  Record current failures separately from failures introduced by the
    refactor.
6.  Capture screenshots or a concise description of the current mobile
    navigation and plugin pages.
7.  Identify any existing user data or database compatibility
    constraints.

### Deliverables

-   `docs/refactor/current-architecture.md`
-   `docs/refactor/plugin-inventory.md`
-   Baseline test/build report.
-   A proposed mapping from current implementation to target
    architecture.

### Acceptance criteria

-   No product code changed.
-   Every existing plugin is accounted for.
-   Existing test/build status is known.
-   Risks and architectural mismatches are documented.

------------------------------------------------------------------------

## Stage 1 --- Define stable contracts and identifiers

**Goal:** Establish shared contracts before implementing registries or
UI changes.

### Tasks

1.  Audit existing plugin IDs and make them stable.
2.  Define a consistent naming convention for:
    -   Plugin IDs.
    -   Capability IDs.
    -   Widget IDs.
    -   Event types.
    -   Folder IDs.
    -   API resource IDs.
3.  Use namespaced IDs where appropriate:
    -   `spotify`
    -   `spotify.search`
    -   `spotify.playback_changed`
    -   `spotify.now-playing`
4.  Define typed models/schemas for plugin metadata.
5.  Define a version field for plugin manifests.
6.  Define how optional metadata is represented.
7.  Define how unknown manifest fields and unsupported manifest versions
    are handled.
8.  Define API error response conventions if the existing API does not
    already have them.
9.  Document compatibility expectations.

### Suggested plugin manifest

Adapt this to the current implementation rather than copying it blindly:

``` typescript
interface PluginManifest {
  id: string;
  name: string;
  description: string;
  version: string;
  icon: string;

  navigation?: {
    enabled: boolean;
    route?: string;
    defaultFolder?: string;
  };

  dashboard?: {
    enabled: boolean;
    widgetIds?: string[];
  };

  capabilities?: string[];

  frontend?: {
    entry?: string;
  };
}
```

The backend and frontend may use language-specific models, but they must
agree on the serialised contract.

### Important rules

-   Do not place executable frontend components in a backend manifest.
-   Do not put React-specific types in a backend contract.
-   Do not expose internal filesystem paths to clients.
-   Do not use a plugin's display name as its ID.
-   Do not make every field mandatory if plugins legitimately do not
    support that feature.

### Acceptance criteria

-   Stable identifiers are documented.
-   A shared manifest contract exists.
-   Existing plugins can be represented without losing current metadata.
-   Contract validation tests exist.

------------------------------------------------------------------------

## Stage 2 --- Centralise frontend plugin registration

**Goal:** Make the frontend discover plugin pages and metadata through
one central registry.

### Tasks

1.  Find existing frontend plugin registration and metadata code.
2.  Implement or consolidate a central registry.
3.  Register each existing plugin through the registry.
4.  Ensure each plugin is registered exactly once.
5.  Expose lookup operations:
    -   Get one plugin by ID.
    -   List all available plugins.
    -   List navigable plugins.
    -   Get plugin route metadata.
    -   Get plugin widget metadata.
6.  Keep actual page components in the existing plugin implementation.
7.  Keep route creation declarative and validated.
8.  Add handling for missing plugin components and invalid route
    metadata.
9.  Add registry tests.

### Suggested interface

``` typescript
interface FrontendPluginDefinition {
  manifest: PluginManifest;
  page?: React.ComponentType;
  widgets?: Record<string, React.ComponentType>;
}
```

The exact shape should fit the existing bundler and route setup.

### Constraints

-   Do not implement arbitrary remote JavaScript loading.
-   Do not use `eval` or execute code from backend metadata.
-   Do not force every plugin to provide a page.
-   Do not break direct links to existing plugin routes.

### Acceptance criteria

-   All current plugin pages are registered centrally.
-   Existing routes still work.
-   Navigation can obtain plugin metadata without hard-coded per-plugin
    entries.
-   A missing plugin page produces a controlled error/empty state rather
    than crashing the application.

------------------------------------------------------------------------

## Stage 3 --- Establish the shared frontend application shell

**Goal:** Make every part of the PWA feel like one application.

### Tasks

1.  Create or consolidate a shared app shell.
2.  Move global navigation into the app shell.
3.  Define the four top-level destinations:
    -   Home.
    -   Plan.
    -   Library.
    -   Toto.
4.  Ensure plugin pages render inside a shared page shell.
5.  Define shared page-header behaviour:
    -   Back navigation.
    -   Page title.
    -   Optional subtitle.
    -   Optional actions.
6.  Standardise:
    -   Spacing.
    -   Typography.
    -   Card treatment.
    -   Border radius.
    -   Icon sizing.
    -   Loading states.
    -   Empty states.
    -   Error states.
    -   Dialogs and action sheets.
7.  Preserve plugin-specific layouts inside the shared shell.
8.  Verify responsive behaviour on the existing mobile PWA.
9.  Keep safe-area insets and mobile browser viewport behaviour correct.
10. Ensure navigation state survives normal route transitions
    appropriately.

### Suggested shared components

-   `AppShell`
-   `BottomNavigation`
-   `PageShell`
-   `PageHeader`
-   `Card`
-   `ListItem`
-   `EmptyState`
-   `LoadingState`
-   `ErrorState`
-   `ConfirmationDialog`
-   `ActionSheet`
-   `Toast`

Do not build a large design-system abstraction for every possible
component. Start with components that are genuinely shared by multiple
pages.

### Acceptance criteria

-   Every existing plugin page uses the shared shell.
-   Main navigation is consistent.
-   No plugin page has a duplicate bottom navigation.
-   Existing page functionality remains available.
-   Layout works on the target mobile screen sizes.
-   Keyboard focus, accessible labels, and touch targets are considered.

------------------------------------------------------------------------

## Stage 4 --- Implement Library navigation and folders in the frontend

**Goal:** Introduce the folder-based plugin browsing experience.

### Tasks

1.  Create the Library landing page.
2.  Display folders as consistent cards or list sections.
3.  Opening a folder displays its contained plugins.
4.  Opening a plugin navigates to its existing route.
5.  Add plugin icons, names, and concise descriptions.
6.  Add a favourites section or affordance.
7.  Add a recently opened section if reliable usage tracking already
    exists or can be implemented simply.
8.  Add a sensible empty state for empty folders.
9.  Add a clear back/breadcrumb behaviour from plugin page to folder.
10. Make the layout work when there are many folders or plugins.
11. Avoid assuming a fixed number of folders or plugins.
12. Do not make folder placement affect plugin registration or
    availability.

### Initial folder configuration

Use a temporary static configuration only if necessary to get the
frontend working. The final source of truth should be the backend in
later stages.

Suggested defaults:

``` json
[
  {
    "id": "productivity",
    "name": "Productivity",
    "icon": "check-circle"
  },
  {
    "id": "entertainment",
    "name": "Entertainment",
    "icon": "music"
  },
  {
    "id": "environment",
    "name": "Environment",
    "icon": "cloud"
  }
]
```

Suggested initial placements:

-   Productivity: Tasks, Habits, Calendar.
-   Entertainment: Spotify, Media.
-   Environment: Weather.

These are defaults, not permanent constraints.

### Acceptance criteria

-   Users can browse folders and open all existing plugin pages.
-   Existing plugin routes remain accessible.
-   The UI does not assume a fixed plugin count.
-   Folder organisation is visually clear and consistent.
-   No backend plugin behaviour has been changed.

------------------------------------------------------------------------

## Stage 5 --- Backend plugin manager and registry

**Goal:** Establish one authoritative backend registry for
installed/available plugins and their lifecycle.

### Tasks

1.  Audit current plugin construction and startup.
2.  Preserve the existing `BasePlugin` and `setup(Core)` approach if it
    is already working.
3.  Implement or consolidate a Plugin Manager.
4.  Register plugin instances through one controlled path.
5.  Validate plugin IDs and duplicate registrations.
6.  Collect validated plugin manifests.
7.  Track lifecycle status:
    -   Discovered.
    -   Initialising.
    -   Active.
    -   Degraded, if supported.
    -   Disabled.
    -   Error.
8.  Record useful startup errors without preventing unrelated plugins
    from starting, unless a plugin is explicitly critical.
9.  Ensure route registration happens exactly once.
10. Define shutdown behaviour for plugins that own background tasks or
    connections.
11. Expose read-only registry information through a core API.
12. Add tests for registration, duplicate IDs, failed startup, and
    shutdown.

### Suggested responsibilities

``` python
class PluginManager:
    def register(self, plugin): ...
    async def initialize_all(self): ...
    async def shutdown_all(self): ...
    def get_plugin(self, plugin_id): ...
    def get_all_plugins(self): ...
    def get_status(self, plugin_id): ...
```

Use synchronous or asynchronous methods according to the existing
startup model.

### Constraints

-   Do not turn this into a dynamic third-party code loader.
-   Do not add plugin hot-reloading unless the current application
    already supports it and there is a concrete need.
-   Do not make one optional plugin failure crash all of Toto.
-   Do not silently hide critical startup failures.
-   Keep plugin instances owned by the application lifecycle.

### Acceptance criteria

-   Every current backend plugin is registered through the manager.
-   Plugin status is available centrally.
-   Duplicate registrations are rejected clearly.
-   Existing plugin routes and functionality continue working.
-   Shutdown handles plugin-owned resources correctly.

------------------------------------------------------------------------

## Stage 6 --- Backend folder and placement persistence

**Goal:** Make Library organisation persistent and user-configurable.

### Tasks

1.  Inspect the existing database and migration conventions.
2.  Add a migration for folder records.
3.  Add a migration for plugin placements.
4.  Add unique constraints and indexes appropriate to the actual user
    model.
5.  Add a service for folder operations.
6.  Add a service for plugin placement operations.
7.  Seed default folders and placements idempotently.
8.  Do not overwrite existing user customisation on subsequent startup.
9.  Add API endpoints for:
    -   Listing folders.
    -   Creating a folder.
    -   Renaming a folder.
    -   Updating a folder icon.
    -   Reordering folders.
    -   Deleting a folder.
    -   Listing plugins in a folder.
    -   Adding/removing a plugin placement.
    -   Reordering plugins within a folder.
10. Validate that referenced plugin IDs exist and are eligible for
    navigation.
11. Decide and document what happens when deleting a non-empty folder:
    -   Prefer requiring plugins to be moved or asking for an explicit
        move-to-default action.
    -   Never silently delete plugin data.
12. Support a plugin appearing in multiple folders without creating
    multiple plugin instances.
13. Define behaviour for a plugin that is removed or unavailable but
    still has a saved placement.

### Suggested conceptual schema

`plugin_folders`

-   `id`
-   `name`
-   `icon`
-   `position`
-   `created_at`
-   `updated_at`

`plugin_placements`

-   `id` or a composite key
-   `plugin_id`
-   `folder_id`
-   `position`
-   `created_at`

If the product has a user/account concept, include the correct ownership
key. Do not assume global folder data if preferences are per-user.

Favourites may be represented as a placement property or separate
preference table. Choose one source of truth and document it.

### API contract examples

``` http
GET    /api/core/folders
POST   /api/core/folders
PATCH  /api/core/folders/{folder_id}
DELETE /api/core/folders/{folder_id}

GET    /api/core/folders/{folder_id}/plugins
PUT    /api/core/plugin-placements
DELETE /api/core/plugin-placements/{placement_id}
```

Adapt route conventions to the existing API.

### Acceptance criteria

-   Existing installations migrate without data loss.
-   Default folders are created only when appropriate.
-   User changes persist across restart.
-   Invalid plugin/folder references are rejected.
-   Folder deletion cannot accidentally delete plugin-owned data.
-   API tests cover normal and invalid operations.

------------------------------------------------------------------------

## Stage 7 --- Connect the frontend to backend folder data

**Goal:** Remove temporary frontend folder configuration and use
backend-owned organisation.

### Tasks

1.  Add typed API client methods for folder endpoints.
2.  Load folder and placement data from the backend.
3.  Add loading, empty, and error states.
4.  Cache data using the existing query/state solution.
5.  Invalidate or update cache after folder/placement mutations.
6.  Add optimistic updates only where rollback behaviour is correct.
7.  Keep plugin metadata sourced from the plugin registry/API, not
    duplicated in folder records.
8.  Merge folder placement data with plugin metadata by stable plugin
    ID.
9.  Handle a placement whose plugin is unavailable.
10. Add basic folder customisation UI if appropriate:
    -   Rename.
    -   Reorder.
    -   Add/remove plugin placement.
11. Keep folder management interactions consistent with the rest of the
    app.

### Acceptance criteria

-   Library uses backend data.
-   Folder and plugin ordering persist.
-   No duplicated plugin metadata is stored in folder records.
-   Backend errors are visible and recoverable.
-   Existing routes remain valid.

------------------------------------------------------------------------

## Stage 8 --- Separate plugin, UI, and capability registries

**Goal:** Make the three registries explicit and prevent accidental
coupling.

### Tasks

1.  Document the responsibility of each registry.
2.  Keep Plugin Registry responsible for identity, metadata, and
    lifecycle.
3.  Keep UI Registry responsible for pages, widgets, and frontend
    contributions.
4.  Keep Capability Registry responsible for backend operations and
    information capabilities.
5.  Define stable references from UI contributions and capabilities to
    their owning plugin.
6.  Ensure folder membership is not used as capability metadata.
7.  Ensure a plugin can expose capabilities without exposing a page.
8.  Ensure a plugin can expose a page without exposing AI tools.
9.  Ensure the backend capability registry is independent of frontend
    component loading.
10. Add consistency checks for unknown plugin references and duplicate
    capability IDs.

### Example

``` text
Plugin: spotify
  UI:
    - spotify.page
    - spotify.now-playing-widget
  Capabilities:
    - spotify.search
    - spotify.playback.read
    - spotify.playback.control
```

### Acceptance criteria

-   UI and AI discovery do not depend on folder structure.
-   Plugin pages and capabilities can be registered independently.
-   Capability IDs are stable and namespaced.
-   Invalid registrations fail clearly.

------------------------------------------------------------------------

## Stage 9 --- Standardise plugin capability contracts

**Goal:** Make plugin functionality discoverable and usable consistently
by Toto and other backend services.

### Tasks

1.  Audit existing tool definitions.
2.  Preserve existing tool schemas and behaviour where possible.
3.  Introduce or consolidate a capability descriptor.
4.  Each descriptor should include:
    -   Stable ID.
    -   Owning plugin ID.
    -   Name.
    -   Description.
    -   Input schema.
    -   Output schema where practical.
    -   Risk/side-effect classification.
    -   Required permissions.
    -   Whether confirmation is required.
5.  Register capabilities centrally during plugin initialisation.
6.  Validate schemas at registration.
7.  Make capability discovery independent of the frontend.
8.  Keep tool execution routed to the owning plugin/service.
9.  Add clear errors for unavailable or disabled plugins.
10. Avoid exposing secrets or internal implementation details in
    capability descriptions.

### Suggested conceptual descriptor

``` python
class CapabilityDefinition:
    id: str
    plugin_id: str
    name: str
    description: str
    input_schema: dict
    output_schema: dict | None
    side_effect: str
    requires_confirmation: bool
    required_permissions: list[str]
```

Use the existing tool schema format if one already exists.

### Risk classifications

At minimum, distinguish:

-   Read-only.
-   Reversible write.
-   Destructive or externally consequential write.

Do not assume that all writes have the same risk.

### Acceptance criteria

-   Existing tools are registered through the capability registry.
-   Tool schemas remain compatible with current model providers.
-   Confirmation rules are explicit and tested.
-   Plugins do not need to know which LLM provider is being used.

------------------------------------------------------------------------

## Stage 10 --- Preserve and refine hierarchical AI tool discovery

**Goal:** Keep tool discovery efficient while making it use the
capability registry.

### Tasks

1.  Inspect the current hierarchical discovery implementation.
2.  Preserve its useful behaviour and existing provider compatibility.
3.  Change its source of truth to registered capabilities.
4.  Define machine-oriented capability categories separately from user
    folders.
5.  Present compact top-level discovery information to the model.
6.  Allow the model to discover more specific capabilities when needed.
7.  Keep discovery descriptions concise and unambiguous.
8.  Validate every discovered capability ID during execution.
9.  Ensure unavailable plugins/capabilities are not advertised as
    usable.
10. Ensure the discovery process cannot bypass permissions or
    confirmation requirements.
11. Add tests for:
    -   Discovery of categories.
    -   Discovery of plugin capabilities.
    -   Unknown capability IDs.
    -   Disabled plugins.
    -   Provider schema compatibility.
    -   Tool execution after discovery.

### Important design rule

Human folders and AI capability categories may differ.

Example:

-   User folder: Entertainment.
-   AI category: Media and playback.
-   Capabilities: Spotify search, playback control, media catalogue
    search.

Do not force the AI to navigate the user's folder tree.

### Acceptance criteria

-   Existing hierarchical discovery remains functional.
-   New capabilities are discoverable without manually editing a
    separate tool list.
-   Folder organisation has no effect on tool discovery.
-   Tool execution still passes backend validation and confirmation
    checks.

------------------------------------------------------------------------

## Stage 11 --- Build the unified Home dashboard service

**Goal:** Aggregate information for Home without moving domain ownership
into Core.

### Tasks

1.  Define the Home dashboard response contract.
2.  Identify the initial sections:
    -   Today/upcoming.
    -   Priorities.
    -   Habit progress.
    -   Relevant widgets.
    -   Later: Toto insights.
3.  Implement a dashboard aggregation service.
4.  Query plugin services through stable interfaces or their existing
    APIs.
5.  Avoid direct access to another plugin's private database tables.
6.  Define behaviour when one plugin is unavailable.
7.  Return partial dashboard data when safe and useful.
8.  Include timestamps or freshness information where relevant.
9.  Avoid expensive repeated calls; use bounded caching if appropriate.
10. Keep the first version deterministic. Do not make LLM calls
    necessary for the dashboard to load.
11. Add API and service tests.

### Example response

``` json
{
  "generated_at": "2026-12-29T09:00:00Z",
  "sections": [
    {
      "id": "today",
      "type": "timeline",
      "title": "Today",
      "items": []
    },
    {
      "id": "priorities",
      "type": "task_list",
      "title": "Priorities",
      "items": []
    },
    {
      "id": "habits",
      "type": "habit_summary",
      "title": "Habits",
      "items": []
    }
  ],
  "warnings": []
}
```

The example is illustrative; define typed schemas in the actual project.

### Acceptance criteria

-   Home can load from one stable dashboard endpoint or a clearly
    documented set of endpoints.
-   A failed optional plugin does not necessarily break the entire
    dashboard.
-   Core does not own or duplicate task, habit, or event records.
-   Dashboard data has predictable ordering and empty-state semantics.
-   The dashboard does not require an LLM call.

------------------------------------------------------------------------

## Stage 12 --- Build the new Home frontend

**Goal:** Deliver a useful, coherent overview.

### Tasks

1.  Replace the current dashboard composition with the new Home layout.
2.  Display a concise date/greeting header.
3.  Display the day's events.
4.  Display relevant tasks/priorities.
5.  Display habit progress.
6.  Display selected plugin widgets.
7.  Reserve a section for Toto insights, initially hidden or populated
    with deterministic suggestions.
8.  Support loading, partial-data, empty, and error states.
9.  Make cards navigate to the relevant detailed plugin page or Plan
    view.
10. Ensure the page is useful even if some plugins are disconnected.
11. Avoid showing too many cards above the fold.
12. Test on the target mobile viewport.

### Design constraints

-   Prioritise information hierarchy over visual decoration.
-   Do not show five arbitrary widgets simply because five are
    available.
-   Avoid duplicated information if the same task appears in both
    priorities and timeline.
-   Give each card a clear destination or action.
-   Keep the Home page scannable.

### Acceptance criteria

-   Home presents a coherent overview.
-   Users can reach detailed functionality from relevant cards.
-   The page handles unavailable plugins gracefully.
-   Existing plugin functionality remains accessible through Library.

------------------------------------------------------------------------

## Stage 13 --- Unify Calendar, Tasks, and Habits under Plan

**Goal:** Provide one planning experience without merging the domain
models.

### Tasks

1.  Audit existing Calendar, Tasks, and Habits page functionality.
2.  List the operations users currently perform in each page.
3.  Identify shared UI components and data requirements.
4.  Build the Plan page with tabs or views such as:
    -   Timeline.
    -   Tasks.
    -   Habits.
5.  Add a day/week selector where appropriate.
6.  Display scheduled events and tasks together where useful.
7.  Keep habit completion and history in a dedicated habit view.
8.  Ensure actions call the owning plugin APIs.
9.  Add navigation from a Plan item to its detailed plugin page where
    appropriate.
10. Define clear semantics for due dates versus scheduled times.
11. Do not automatically convert a task due date into a calendar event.
12. Do not automatically mark a habit complete merely because a calendar
    event exists.
13. Add cross-plugin integration only when the user explicitly performs
    an action or a clearly defined rule says it should happen.
14. Test timezone and date-boundary behaviour.

### Example conceptual views

**Timeline** - Calendar events. - Scheduled tasks, if supported. -
Time-ordered items.

**Tasks** - Inbox. - Today. - Upcoming. - Completed. - Project/label
filters if supported by the existing task model.

**Habits** - Today's habits. - Completion controls. -
Streak/history/statistics.

### Acceptance criteria

-   Users can access calendar, tasks, and habits through Plan.
-   Existing detailed plugin pages remain available in Library.
-   No duplicate domain records are introduced.
-   Date and completion semantics remain correct.
-   The new Plan UI does not regress existing plugin operations.

------------------------------------------------------------------------

## Stage 14 --- Introduce frontend context for Toto

**Goal:** Let the assistant understand where the user is and what they
are interacting with.

### Tasks

1.  Define a small, typed frontend context contract.
2.  Include only relevant information:
    -   Current route/page.
    -   Current plugin ID, if applicable.
    -   Current view.
    -   Selected entity type and ID, if applicable.
    -   Optional safe display context.
3.  Pass context through the existing chat request mechanism.
4.  Do not send entire page state or large data objects by default.
5.  Do not send secrets, access tokens, or sensitive fields.
6.  Treat client context as advisory.
7.  Backend must verify that the referenced entity exists and that the
    user/session can access it.
8.  Add context expiry or refresh behaviour where necessary.
9.  Add tests for missing, stale, malformed, and inaccessible
    selections.

### Example

``` json
{
  "page": {
    "id": "spotify",
    "plugin_id": "spotify",
    "view": "album"
  },
  "selection": {
    "entity_type": "album",
    "entity_id": "example-id"
  }
}
```

### Acceptance criteria

-   Toto can receive the current page and selected entity context.
-   Context is not treated as proof of authorisation.
-   Invalid or stale context does not break conversation.
-   Existing chat requests remain compatible or are migrated safely.

------------------------------------------------------------------------

## Stage 15 --- Build a context builder in the intelligence layer

**Goal:** Assemble relevant context in a controlled and testable way.

### Tasks

1.  Audit how conversation history and memory are currently assembled.
2.  Introduce a Context Builder only if this does not duplicate an
    existing context pipeline.
3.  Define context sources:
    -   Current date/time and timezone.
    -   Current frontend context.
    -   Relevant conversation state.
    -   Relevant plugin information.
    -   Relevant memory/knowledge retrieval.
4.  Use explicit budgets and limits for each context source.
5.  Fetch plugin information only when relevant.
6.  Prefer summaries and targeted retrieval over dumping entire datasets
    into prompts.
7.  Keep sensitive information out unless necessary and authorised.
8.  Track context provenance internally for debugging.
9.  Handle unavailable context sources gracefully.
10. Add tests for context selection, size limits, and missing sources.

### Important design rule

Do not eagerly query every plugin on every message. The context builder
should use a small baseline and targeted retrieval.

### Acceptance criteria

-   Context assembly is centralised and testable.
-   Token/context growth is bounded.
-   Current frontend context is available when supplied.
-   Existing memory and tool-discovery behaviour is preserved.
-   Plugin failures do not make all assistant conversations fail.

------------------------------------------------------------------------

## Stage 16 --- Standardise AI action proposals and confirmations

**Goal:** Make interactive AI actions safe, transparent, and reusable.

### Tasks

1.  Audit the existing write-confirmation mechanism.
2.  Preserve the existing requirement for confirmation on write
    operations.
3.  Define a structured action proposal format.
4.  Include:
    -   Action ID.
    -   Owning capability.
    -   Human-readable summary.
    -   Parameters or safe preview.
    -   Risk classification.
    -   Expiry or validity information where appropriate.
5.  Ensure the backend revalidates the proposal when the user confirms.
6.  Do not trust client-supplied tool arguments after preview.
7.  Prevent replay or duplicate execution where possible.
8.  Return structured success/failure results.
9.  Make cancellation explicit.
10. Ensure destructive actions receive stronger confirmation where
    appropriate.

### Example conceptual proposal

``` json
{
  "id": "proposal-id",
  "capability": "calendar.create_event",
  "summary": "Create a gym event on Thursday at 18:00",
  "risk": "write",
  "status": "pending_confirmation"
}
```

### Acceptance criteria

-   AI write actions are presented as explicit proposals.
-   Confirmation is checked server-side.
-   Expired or altered proposals are rejected.
-   Existing confirmation behaviour is not weakened.
-   Duplicate execution is prevented or safely handled.

------------------------------------------------------------------------

## Stage 17 --- Interactive AI response components

**Goal:** Let Toto return useful UI components, not only prose.

### Tasks

1.  Define a small set of supported response types:
    -   Text.
    -   Entity summary.
    -   List.
    -   Timeline.
    -   Calendar proposal.
    -   Task proposal.
    -   Confirmation card.
    -   Error/result card.
2.  Define typed payload schemas for each response type.
3.  Keep rendering in the frontend.
4.  Keep the backend responsible for returning structured data, not
    arbitrary executable UI.
5.  Validate response payloads.
6.  Provide a fallback text rendering for unknown component types.
7.  Make interactive buttons call explicit backend actions.
8.  Reuse existing plugin components where practical.
9.  Ensure the user can inspect what an action will do before confirming
    it.

### Constraints

-   Do not allow the model to return arbitrary HTML or JavaScript for
    execution.
-   Do not allow model-generated component names to load arbitrary
    modules.
-   Use an allowlist of supported UI component types.
-   Keep the protocol frontend-independent enough that a desktop client
    can render equivalent interactions.

### Acceptance criteria

-   Toto can return structured, typed responses.
-   Unsupported components degrade gracefully.
-   Actions are validated and authorised by the backend.
-   No arbitrary model-generated code is executed.

------------------------------------------------------------------------

## Stage 18 --- Event bus foundation

**Goal:** Allow plugins and core services to communicate without direct
coupling.

### Tasks

1.  Audit existing event/callback mechanisms.
2.  Reuse an existing event system if it is adequate.
3.  Otherwise implement an in-process asynchronous event bus.
4.  Define a standard event envelope:
    -   Event ID.
    -   Event type.
    -   Version.
    -   Source plugin/service.
    -   Timestamp.
    -   Payload.
5.  Define subscription and unsubscription lifecycle.
6.  Ensure subscriber errors are isolated and logged.
7.  Prevent unbounded task creation or uncontrolled event recursion.
8.  Define whether handlers run inline, asynchronously, or through a
    bounded queue.
9.  Add tests for ordering expectations, handler failure, cancellation,
    and shutdown.
10. Add only the initial events needed by current features.

### Initial event examples

-   `task.created`
-   `task.updated`
-   `task.completed`
-   `habit.completed`
-   `calendar.event_created`
-   `calendar.event_updated`
-   `plugin.connected`
-   `plugin.disconnected`

Do not publish noisy events such as every transient playback update
unless there is a real consumer.

### Reliability guidance

An in-process bus is sufficient for the current single-server
architecture. It is not automatically durable.

For important workflows that must survive a process crash, later
consider a persistent outbox or job table. Do not claim guaranteed
delivery from an in-memory event bus.

### Acceptance criteria

-   Plugins can publish typed events.
-   Core services can subscribe without importing plugin internals.
-   Subscriber failures do not crash unrelated event handlers.
-   Event lifecycle is cleaned up on shutdown.
-   Tests cover failure and cancellation behaviour.

------------------------------------------------------------------------

## Stage 19 --- Activity feed

**Goal:** Record meaningful events in a unified history.

### Tasks

1.  Define which events are meaningful user-facing activities.
2.  Do not turn every internal event into an activity.
3.  Implement an Activity Manager.
4.  Add a migration for persistent activities.
5.  Record selected events from Tasks, Habits, Calendar, and relevant
    core actions.
6.  Include:
    -   Stable activity ID.
    -   Type.
    -   Source.
    -   Title.
    -   Optional description.
    -   Related entity type/ID.
    -   Timestamp.
    -   Small structured metadata payload.
7.  Define retention and cleanup behaviour.
8.  Add pagination and sensible limits.
9.  Avoid storing unnecessary personal data in activity metadata.
10. Add a frontend activity feed only when there is a clear
    destination/use case.

### Important distinction

An activity such as "task completed" is not proof of time spent working.
Do not infer duration from completion events.

### Acceptance criteria

-   Selected events create consistent activity records.
-   Activities can be queried in chronological order.
-   Activity recording failures do not break the original task/habit
    operation.
-   Duplicate activity creation is handled where event retries are
    possible.

------------------------------------------------------------------------

## Stage 20 --- Notification foundation

**Goal:** Provide one consistent notification path across plugins.

### Tasks

1.  Audit existing notification mechanisms.
2.  Define a core notification model.
3.  Support:
    -   Title.
    -   Body.
    -   Source.
    -   Type.
    -   Priority.
    -   Created time.
    -   Read/dismissed state.
    -   Optional action reference.
4.  Add APIs to list, mark read, and dismiss.
5.  Define notification deduplication keys where appropriate.
6.  Add user preferences for notification categories.
7.  Avoid allowing plugins to send arbitrary unlimited notifications.
8.  Add frontend notification centre or indicator.
9.  Keep push notifications as a later extension unless already
    supported.

### Acceptance criteria

-   Notifications have a consistent schema.
-   Users can read and dismiss notifications.
-   Duplicate notifications can be prevented for recurring conditions.
-   Plugins cannot bypass core notification preferences.

------------------------------------------------------------------------

## Stage 21 --- Proactive engine, deterministic first

**Goal:** Surface useful suggestions without relying on continuous LLM
reasoning.

### Tasks

1.  Define a Suggestion model.
2.  Define suggestion lifecycle:
    -   New.
    -   Seen.
    -   Dismissed.
    -   Actioned.
    -   Expired.
3.  Implement deterministic rules first.
4.  Candidate initial rules:
    -   Overdue task.
    -   Upcoming deadline.
    -   A relevant free time block, if reliable scheduling data exists.
    -   A habit due today.
    -   A disconnected integration requiring attention.
5.  Add deduplication.
6.  Add expiry.
7.  Add priority limits and rate limits.
8.  Make every suggestion explain why it appeared.
9.  Make actions explicit and safe.
10. Add tests for repeated evaluation and dismissal.

### Example suggestion

``` json
{
  "id": "suggestion-id",
  "type": "overdue_task",
  "title": "A task is overdue",
  "description": "Review whether this task should be rescheduled.",
  "priority": "medium",
  "status": "new",
  "actions": [
    {
      "id": "open_task",
      "label": "View task",
      "type": "navigate"
    }
  ]
}
```

### Acceptance criteria

-   Rules produce deterministic suggestions.
-   Repeated scheduler runs do not create duplicate active suggestions.
-   Dismissed suggestions are not immediately recreated.
-   Suggestions can be opened, dismissed, or actioned.
-   The engine does not automatically modify user plans without
    permission.

------------------------------------------------------------------------

## Stage 22 --- AI-assisted proactive insights

**Goal:** Use AI to interpret relevant data after the deterministic
proactive foundation is reliable.

### Tasks

1.  Define which data sources the AI may inspect.
2.  Retrieve only relevant, bounded summaries.
3.  Use deterministic rules to decide when an AI analysis is worth
    running.
4.  Ask the LLM to identify patterns or propose useful next steps.
5.  Validate output against a strict schema.
6.  Store provenance and the data window used.
7.  Apply rate limits and deduplication.
8.  Do not present speculation as fact.
9.  Distinguish observed facts from recommendations.
10. Require confirmation for any resulting write action.
11. Provide controls to disable or reduce proactive AI.

### Examples

-   Several project tasks remain unscheduled before a deadline.
-   A user has repeatedly postponed a task.
-   The coming week appears unusually busy.
-   A project has had no recorded activity for a period.

These should be phrased as observations with appropriate uncertainty,
not judgements about the user.

### Acceptance criteria

-   AI insights are bounded and schema-validated.
-   AI does not autonomously make consequential changes.
-   Insights identify the relevant time period or evidence.
-   Users can dismiss and control proactive behaviour.

------------------------------------------------------------------------

## Stage 23 --- Global search

**Goal:** Search across plugins and core resources from one interface.

### Tasks

1.  Define a search provider interface.
2.  Allow plugins to register search providers.
3.  Define a common result schema:
    -   Result type.
    -   Source plugin.
    -   Stable entity ID.
    -   Title.
    -   Optional snippet.
    -   Navigation target or resolvable reference.
    -   Optional timestamp.
4.  Implement a core search orchestrator.
5.  Add plugin providers for the initial useful resources:
    -   Tasks.
    -   Calendar events.
    -   Habits, if meaningful.
    -   Media catalogue.
    -   Spotify, where API limits and use cases permit.
    -   Plugin/folder names.
6.  Add pagination or result limits.
7.  Add timeouts and partial-result handling.
8.  Avoid making every provider mandatory for a search response.
9.  Add frontend search UI.
10. Support keyboard navigation and mobile-friendly interaction.
11. Consider full-text or semantic indexing only when the basic provider
    model proves insufficient.

### Example

``` json
{
  "results": [
    {
      "type": "task",
      "plugin_id": "tasks",
      "entity_id": "task-123",
      "title": "Buy gym shoes"
    },
    {
      "type": "event",
      "plugin_id": "calendar",
      "entity_id": "event-456",
      "title": "Gym session"
    }
  ]
}
```

### Acceptance criteria

-   Search can return results from more than one plugin.
-   One failing provider does not necessarily fail all search.
-   Result navigation resolves to the correct plugin/entity.
-   Search does not leak data the current user/session cannot access.

------------------------------------------------------------------------

## Stage 24 --- Weekly review

**Goal:** Connect activity, planning, habits, and projects into a useful
periodic review.

### Tasks

1.  Define the review time window and timezone behaviour.
2.  Aggregate:
    -   Tasks completed.
    -   Tasks still open or overdue.
    -   Habit completion.
    -   Calendar commitments.
    -   Relevant project activity.
3.  Clearly distinguish missing data from zero activity.
4.  Generate a deterministic summary first.
5.  Optionally add an AI interpretation layer.
6.  Let the user review and edit proposed priorities.
7.  Let the user approve any calendar/task changes.
8.  Store the review so it can be revisited.
9.  Avoid treating productivity metrics as moral judgements.
10. Add tests for week boundaries, timezone changes, and empty data.

### Acceptance criteria

-   Weekly review uses consistent date windows.
-   Data is sourced from owning plugins.
-   The user can inspect evidence behind summaries.
-   Proposed changes require confirmation.
-   Review generation is repeatable and does not duplicate records.

------------------------------------------------------------------------

## Stage 25 --- Multi-frontend readiness

**Goal:** Ensure the backend can support mobile, desktop, and voice
clients.

### Tasks

1.  Audit backend code for frontend-specific assumptions.
2.  Remove React/PWA-specific concepts from backend service contracts.
3.  Standardise API schemas.
4.  Ensure stable IDs and pagination.
5.  Ensure errors are machine-readable.
6.  Ensure authentication and authorisation are enforced server-side.
7.  Separate persistent user preferences from transient frontend state.
8.  Define a client metadata contract only where needed.
9.  Ensure capability execution does not depend on the current frontend.
10. Define how frontend-specific capabilities are discovered.
11. Document API compatibility/versioning policy.
12. Add API contract tests.

### Important distinction

A mobile client and desktop client may have different layouts, but they
should use the same domain APIs and backend capabilities.

Do not make the backend return React components or assume a particular
screen size.

### Acceptance criteria

-   Core APIs are usable without the current PWA.
-   No backend operation depends on a frontend route.
-   Client context is optional and validated.
-   API contracts are documented and tested.

------------------------------------------------------------------------

## Stage 26 --- Desktop frontend foundation (future)

**Goal:** Create a desktop interface using the same backend and domain
contracts.

This stage is future work and should not delay the mobile refactor.

### Suggested desktop experience

-   Persistent sidebar with Home, Plan, Library, and Toto.
-   Expandable folder navigation.
-   Main content area for plugin pages.
-   Optional right-hand Toto/context panel.
-   Resizable panels where useful.
-   Global command palette.
-   Keyboard shortcuts.
-   Multi-column dashboards.

### Tasks

1.  Choose the desktop technology based on actual requirements.
2.  Reuse shared domain types and API clients.
3.  Reuse visual tokens and components where technically sensible.
4.  Do not force mobile layouts into desktop.
5.  Support deep links to plugin pages and entities.
6.  Keep desktop-specific state local unless it is a user preference
    that should sync.
7.  Test keyboard and accessibility behaviour.

### Acceptance criteria

-   Desktop uses the same backend and plugin capabilities.
-   Desktop does not require a separate copy of domain data.
-   Desktop navigation can represent folders and plugin pages.
-   Mobile behaviour remains unaffected.

------------------------------------------------------------------------

## Stage 27 --- Voice and device integration readiness (future)

**Goal:** Allow voice and device clients to use Toto's capabilities
safely.

### Tasks

1.  Reuse the Capability Registry and execution layer.
2.  Define a voice-friendly discovery description for capabilities.
3.  Keep confirmation requirements consistent across interfaces.
4.  Define how ambiguous commands are clarified.
5.  Define device identity and authentication separately from user
    identity.
6.  Ensure voice clients cannot bypass permission checks.
7.  Support concise spoken responses.
8.  Avoid requiring UI-specific context for core operations.

### Acceptance criteria

-   Voice can call the same backend capabilities.
-   Permissions and confirmation rules remain enforced.
-   Voice integration does not require duplicating plugin business
    logic.

------------------------------------------------------------------------

# 5. Cross-cutting technical requirements

These requirements apply to all stages.

## 5.1 Database and migrations

-   Use the project's existing migration framework.
-   Never delete or recreate user data to simplify a migration.
-   Make default seeding idempotent.
-   Add indexes for common lookup and ordering operations.
-   Use foreign keys where supported and appropriate.
-   Define deletion behaviour explicitly.
-   Keep plugin-owned tables separate from core-owned tables.
-   Test migrations against a copy or fixture representing an existing
    installation.
-   Document rollback limitations for migrations that cannot safely be
    reversed.

## 5.2 API design

-   Use consistent naming and response envelopes.
-   Validate request and response schemas.
-   Return clear status codes.
-   Avoid exposing internal exception text to clients.
-   Include pagination for potentially large lists.
-   Make write operations idempotent where possible.
-   Use concurrency/version checks where stale updates could overwrite
    user changes.
-   Document route ownership.

## 5.3 Security

-   Backend authorisation is authoritative.
-   Client-provided plugin IDs, entity IDs, routes, and action names
    must be validated.
-   Never trust AI-generated arguments.
-   Never expose API keys or OAuth tokens in plugin manifests, search
    results, logs, or assistant context.
-   Keep existing confirmation requirements.
-   Do not allow arbitrary code execution through plugin metadata or AI
    response payloads.
-   Validate agent-originated operations under the existing agent
    authentication and confirmation model.
-   Log security-relevant failures without logging secrets.

## 5.4 Reliability

-   Optional plugin failures should be isolated.
-   Background jobs need bounded concurrency.
-   Event handlers need error isolation.
-   External API timeouts should be explicit.
-   Dashboard and search should support partial results where safe.
-   Do not block application startup on non-critical integrations
    indefinitely.
-   Provide health/status information that distinguishes disconnected,
    degraded, disabled, and failed.

## 5.5 Observability

Add structured logs for:

-   Plugin registration and lifecycle.
-   Capability registration.
-   Tool discovery and execution.
-   Event publication and handler failures.
-   Dashboard aggregation failures.
-   Search provider failures.
-   Proactive suggestion generation.
-   Confirmation and action execution.

Avoid logging sensitive payloads or full personal records unnecessarily.

## 5.6 Testing strategy

For each stage, include relevant tests:

-   Unit tests for core services and models.
-   Integration tests for plugin registration and APIs.
-   Migration tests for database changes.
-   Frontend component tests for navigation and states.
-   End-to-end tests for critical user flows.
-   Regression tests for existing plugin functionality.

At minimum, maintain end-to-end coverage for:

1.  Open Library.
2.  Open a folder.
3.  Open a plugin page.
4.  Use a plugin's existing core functionality.
5.  Open Plan and complete a task.
6.  Open Toto and execute a read-only capability.
7.  Propose a write action and confirm it.
8.  Restart the backend and verify folder preferences persist.

------------------------------------------------------------------------

# 6. Suggested API surface

This is a target outline, not a demand to create every endpoint
immediately.

``` text
/api/core
  GET    /plugins
  GET    /plugins/{plugin_id}
  GET    /folders
  POST   /folders
  PATCH  /folders/{folder_id}
  DELETE /folders/{folder_id}
  GET    /folders/{folder_id}/plugins
  PUT    /plugin-placements
  DELETE /plugin-placements/{placement_id}
  GET    /activities
  GET    /notifications
  PATCH  /notifications/{notification_id}
  GET    /search

/api/dashboard
  GET    /overview

/api/ai
  POST   /chat
  POST   /discover
  POST   /actions/{proposal_id}/confirm
  POST   /actions/{proposal_id}/cancel

/api/plugins/{plugin_id}
  Plugin-owned routes remain here or follow the current established convention.
```

Do not create duplicate endpoints if equivalent functionality already
exists. Prefer adapting the existing route and documenting the contract.

------------------------------------------------------------------------

# 7. Frontend interaction requirements

## 7.1 Navigation

-   Main navigation always exposes Home, Plan, Library, and Toto.
-   Active destination is visually clear.
-   Opening a plugin preserves a clear route back to its folder or
    Library.
-   Direct links to plugin pages work.
-   Unknown plugin routes show a controlled not-found/unavailable state.
-   Navigation does not depend on plugin load order.

## 7.2 Plugin pages

Every plugin page should use the shared shell but retain its
domain-specific content.

Shared elements:

-   Header.
-   Back navigation.
-   Optional page actions.
-   Consistent content width and spacing.
-   Standard loading and error states.
-   Standard confirmation and toast behaviour.

Do not force all plugin pages into identical card layouts.

## 7.3 Home

-   Show the most relevant information first.
-   Avoid duplicate representations of the same item.
-   Provide a clear path to detailed views.
-   Keep widgets optional and configurable over time.
-   Handle partial data.

## 7.4 Plan

-   Distinguish tasks, events, and habits visually and semantically.
-   Make date and time information unambiguous.
-   Avoid accidental creation of duplicate events/tasks.
-   Keep completion actions obvious and reversible where possible.

## 7.5 Toto

-   Make the assistant accessible globally.
-   Show tool activity where useful.
-   Distinguish suggestions from completed actions.
-   Show confirmation UI for writes.
-   Render structured results using an allowlisted component set.
-   Preserve conversation state according to existing behaviour.

------------------------------------------------------------------------

# 8. Migration and compatibility plan

The refactor must not require users to lose their current data or
relearn every plugin.

## 8.1 Routes

-   Preserve existing plugin URLs where possible.
-   If routes change, add redirects or compatibility handling.
-   Do not remove old routes until the new navigation has been tested.

## 8.2 Plugin metadata

-   Migrate existing metadata into the new manifest contract.
-   Preserve existing icon, name, description, route, and widget
    information.
-   Do not create a second manually maintained list.

## 8.3 Database

-   Add additive migrations first.
-   Seed folders and placements without overwriting user changes.
-   Preserve plugin tables.
-   Avoid data migrations unless necessary.
-   If a data migration is necessary, make it explicit, tested, and
    recoverable.

## 8.4 AI tools

-   Preserve existing tool IDs where practical.
-   If IDs must change, provide a compatibility mapping during
    migration.
-   Preserve confirmation requirements.
-   Test with the actual configured model/provider formats.

## 8.5 Rollout

Prefer feature flags or incremental route rollout if the current
application supports them. Do not add a complicated feature-flag
framework solely for this refactor.

------------------------------------------------------------------------

# 9. Explicit non-goals

Do not implement these as part of the initial refactor:

-   Microservices.
-   Distributed plugin execution.
-   Arbitrary third-party plugin installation.
-   Runtime loading of remote frontend JavaScript.
-   A full replacement of the existing plugin architecture.
-   Rewriting all plugin business logic.
-   Replacing the current database.
-   Replacing the LLM router.
-   Automatically merging task, habit, and calendar data models.
-   Automatically modifying the user's schedule without confirmation.
-   A fully autonomous AI agent that continuously makes changes.
-   A complex workflow automation builder.
-   A desktop application before the backend and mobile contracts are
    stable.

These may be considered later if real requirements justify them.

------------------------------------------------------------------------

# 10. Definition of done for the overall refactor

The refactor is considered successful when all of the following are
true.

## Product

-   Toto has four clear primary destinations: Home, Plan, Library, and
    Toto.
-   Existing plugin pages are accessible through folders in Library.
-   Plugins feel like parts of one application.
-   Home provides a useful overview.
-   Plan unifies access to calendar, tasks, and habits without
    duplicating their data.
-   Toto can interact with capabilities across plugins.
-   The UI remains usable without AI.

## Architecture

-   Backend plugin lifecycle is centrally managed.
-   Plugin metadata has a stable contract.
-   Folder organisation is separate from plugin functionality.
-   UI contributions and AI capabilities are separate registries.
-   Plugins own their domain data.
-   Cross-plugin communication uses defined interfaces/events rather
    than uncontrolled imports.
-   The backend is independent of the current frontend.

## Intelligence

-   Tool discovery uses registered capabilities.
-   Capability discovery is independent of user folders.
-   Context is bounded and relevant.
-   Frontend context is validated server-side.
-   AI write actions use explicit confirmation.
-   Structured AI responses use an allowlisted protocol.

## Reliability and safety

-   Existing data is preserved.
-   Existing plugin functionality continues working.
-   Migrations are tested.
-   Plugin failures are isolated where possible.
-   Errors are observable.
-   Security and confirmation rules are not weakened.
-   Tests cover the new core services and critical user flows.

------------------------------------------------------------------------

# 11. Recommended execution order and agent coordination

The stages have dependencies. Do not parallelise work that changes the
same contracts or files before those contracts are agreed.

## Workstream A --- Contracts and platform foundations

Stages: - 0: Audit. - 1: Contracts. - 5: Plugin Manager. - 6: Folder
persistence. - 8: Registry separation. - 9: Capability contracts.

This workstream establishes backend foundations.

## Workstream B --- Frontend shell and Library

Stages: - 2: Frontend registry. - 3: App shell. - 4: Library UI. - 7:
Backend folder integration.

This can proceed after the manifest and folder API contracts are agreed.
Early UI prototyping can use temporary fixtures, but fixtures must be
removed before completion.

## Workstream C --- Home and Plan

Stages: - 11: Dashboard service. - 12: Home UI. - 13: Plan UI.

This workstream depends on understanding existing plugin APIs and data
semantics.

## Workstream D --- Intelligence

Stages: - 10: Tool discovery. - 14: Frontend context. - 15: Context
Builder. - 16: Action proposals. - 17: Interactive responses.

This workstream depends on stable capability contracts.

## Workstream E --- Proactive platform

Stages: - 18: Event bus. - 19: Activity. - 20: Notifications. - 21:
Deterministic proactive engine. - 22: AI-assisted insights. - 24: Weekly
review.

This workstream should begin only after event and domain contracts are
stable.

## Workstream F --- Search and future clients

Stages: - 23: Search. - 25: Multi-frontend readiness. - 26: Desktop. -
27: Voice.

These can be scheduled after the core interfaces stabilise.

### Agent coordination rules

If multiple coding agents are used:

1.  Assign each agent a clearly bounded stage or workstream.
2.  Have one coordinating agent own shared contracts and integration.
3.  Do not let two agents independently redesign the plugin manifest,
    API schemas, or database tables.
4.  Require agents to report files changed, tests run, assumptions, and
    unresolved issues.
5.  Merge foundational contracts before dependent work.
6.  Require integration tests after merging workstreams.
7.  Do not accept a stage solely because its code compiles; check its
    acceptance criteria.
8.  Keep a `docs/refactor/progress.md` file with stage status:
    -   Not started.
    -   In progress.
    -   Blocked.
    -   Complete.
9.  Record decisions and deviations in `docs/refactor/decisions.md`.
10. If repository reality conflicts with this document, report the
    mismatch and propose the smallest safe adaptation rather than
    forcing the code to match the document literally.

------------------------------------------------------------------------

# 12. Required agent completion report

At the end of each stage, the implementing agent must provide:

``` text
Stage:
Status:

Summary:
- ...

Files added:
- ...

Files modified:
- ...

Database/API changes:
- ...

Behaviour preserved:
- ...

Tests added:
- ...

Commands run and results:
- ...

Known limitations:
- ...

Follow-up work:
- ...

Acceptance criteria:
- [ ] ...
- [ ] ...
```

The agent must not claim completion if an acceptance criterion has not
been met. Any incomplete criterion must be listed explicitly with a
reason.

------------------------------------------------------------------------

# 13. First implementation assignment

The first coding assignment should be **Stage 0 only**.

Do not start the refactor by creating a new architecture from
assumptions.

The first agent should inspect the actual repository, produce the
architecture and plugin inventory documents, run the baseline checks,
and recommend the smallest sequence of changes that maps this
specification onto the current code.

After Stage 0 is reviewed, begin Stages 1--4 for the frontend contracts,
registry, shared shell, and Library experience. Backend folder
persistence can then be added in Stages 5--7.

The guiding principle for every implementation decision is:

> Keep plugins modular, make the core cohesive, and make the experience
> feel like one intelligent system.
