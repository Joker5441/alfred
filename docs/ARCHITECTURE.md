# Architecture

This explains how Alfred is built, in plain English first and with technical detail after.

## The big picture

Alfred is a single web app that runs on your computer. It has four layers:

```
┌────────────────────────────────────────────────────────────────────┐
│  1. Screens (React components)                                     │
│     Dashboard · Calendar · Tasks · Inbox · Approvals · Workspaces  │
│     Alfred chat panel · Settings                                   │
└───────────────▲───────────────────────────────┬────────────────────┘
                │ reads state                    │ dispatch(command)
┌───────────────┴───────────────────────────────▼────────────────────┐
│  2. Client store (src/store)                                        │
│     Holds a copy of all data; applies changes instantly, then saves │
└───────────────▲───────────────────────────────┬────────────────────┘
                │ new state                      │ POST /api/commands
┌───────────────┴───────────────────────────────▼────────────────────┐
│  3. Server (src/app/api, src/server)                                │
│     Validates and applies commands · runs the assistant             │
└───────────────▲───────────────────────────────┬────────────────────┘
                │                                │
┌───────────────┴────────────┐   ┌──────────────▼────────────────────┐
│  4a. Business logic         │   │  4b. Storage                       │
│  (src/core: commands,       │   │  data/alfred-db.json               │
│  queries, briefing,         │   │  (seeded from src/mock-data)       │
│  privacy, assistant)        │   │                                    │
└─────────────────────────────┘   └────────────────────────────────────┘
```

**Why it's built this way:** every screen reads the same data and every change goes through the same rules, so when you tick off the Airbnb cleaning task, the Airbnb workspace, the unified to-do list, the dashboard, the activity feed and Alfred's answers all agree immediately.

## The data model

Everything lives in one `AlfredState` object (`src/core/types.ts`):

| Collection | Examples |
| --- | --- |
| `projects` | The six workspaces plus anything Shalin creates |
| `tasks`, `events`, `messages`, `contacts` | Linked to a project by `projectId` |
| `notifications`, `activity`, `approvals` | Cross-project feeds |
| `milestones`, `documents`, `risks`, `notes`, `checklist` | Workspace detail |
| `properties`, `bookings` | The short-let flat |
| `metrics`, `enquiries`, `posts`, `websitePages`, `websiteChanges` | London Visual Diary |
| `settings`, `meta` | Preferences, privacy switches, scenario date |

Records point at each other with stable IDs and typed links (`EntityRef = { kind, id }`): a notification links to the task it's about, a cleaning task links to its booking, an email links to a flat-sale milestone. The "Related" chips in the UI follow these links.

## Changing data: commands

A command is a small, validated description of a change, e.g. `{ type: "task.complete", taskId: "t-air-clean" }`.

- Schemas: `src/core/commands/schema.ts` (Zod validates every command).
- Handlers: `src/core/commands/index.ts` (`executeCommand(state, command, ctx)`).
- Handlers are **pure**: they take the state and return a new state plus a result (`summary`, optional `undo` command, `simulated` flag). No files, no network.
- The browser runs the same handler for an instant update, then the server runs it again and saves. If saving fails, the browser rolls back.
- Side effects across modules happen in handlers, e.g. completing a task resolves notifications linked to it, and approving an approval runs its embedded command.

## Reading data: queries and the briefing

`src/core/queries.ts` answers questions like "what's due today", "is the flat free next weekend", "how is the photography business doing". `src/core/briefing.ts` builds the daily briefing. The dashboard and the assistant both use these functions, so Alfred never says something the screen contradicts.

## Privacy scoping

`src/core/privacy.ts` → `scopeState(state)` returns a copy of the state without:

- professional projects that are switched off (Settings → Privacy), and
- archived projects.

Unified views and the assistant only ever receive the scoped state. Workspaces for excluded projects show a locked screen. In a real deployment this would be backed by proper permissions, disconnection and data deletion.

## The assistant

```
message ──▶ /api/assistant ──▶ pickProvider(settings)
                                   ├─ mockProvider (today): ordered rule-based intents
                                   └─ claudeProvider (future): Claude API with tools
                 reply ◀── text + rich blocks + suggestions + optional proposal
```

- **Interface:** `AssistantProvider` (`src/core/assistant/types.ts`).
- **Mock provider:** `src/core/assistant/mock/`. `nlp.ts` handles language (dates like "next weekend", project and contact names); `intents.ts` holds the skills, checked in order. Answers are built only from queries.
- **Safe actions** (create or complete a task) run immediately through `deps.run(command)` and can be undone.
- **Risky actions** (block dates, change prices, send replies, change settings, create projects) come back as a **proposal**. The user confirms, or sends it to the Approvals queue.
- **Unsupported requests** get an honest "I can't do that yet".
- **Future Claude provider:** implement `respond()` using the Anthropic SDK on the server, expose queries as read-only tools and commands as action tools (risky ones returned as proposals), keep the API key server-side, and keep the mock provider as a fallback.

## Integrations

`src/integrations/types.ts` defines the interfaces real connectors must implement: `CalendarSource`, `MessageSource`, `SocialAnalyticsSource`, `RentalChannel` and `OutboundGateway`. `src/integrations/mock.ts` provides mock versions; `src/integrations/registry.ts` powers the Settings → Integrations cards.

How a real integration would fit:

1. A connector implements the interface (e.g. Google Calendar → `CalendarSource`).
2. A sync step imports its records into Alfred's state (tagged with their source).
3. Screens and the assistant keep working unchanged, because they only read Alfred's records.
4. Outbound actions go through Approvals, then through an `OutboundGateway`. The demo gateway (`simulatedGateway`) only records what would have happened.

## Storage

`src/server/store.ts` reads and writes `data/alfred-db.json`:

- created from the seed on first run (or when `schemaVersion` changes);
- written atomically (temp file, then rename);
- operations are serialised so overlapping requests can't overwrite each other;
- **rolling dates:** if the scenario's day is in the past and the setting is on, every date moves forward so the demo stays current.

To move to a database (SQLite, Postgres…), keep `loadState`, `mutateState` and `resetState` and change their insides. Nothing else touches the file.

## The scenario (mock data)

`src/mock-data/` writes the fictional story relative to "today" (`context.ts` has helpers like `d(1)` for tomorrow and `wd(0)` for the next working day). Work meetings land on working days; "this weekend" at the flat is always booked and "next weekend" is always free, so the demo works on any day.

## Rendering model

- **Next.js 16 App Router**; pages are mostly client components fed by the store.
- The root layout (`src/app/layout.tsx`) awaits `connection()` and loads the state on every request, so the first paint already has data.
- **Cache Components is intentionally disabled** (simple, dynamic, single-user). Next.js 17 is expected to enable it by default; migrating will mean wrapping the data load in `<Suspense>`.

## Layouts

Alfred has two interchangeable layouts chosen by `settings.uiStyle`:

- **Minimal** (`src/components/minimal/`): a top bar without a sidebar; the home page is a greeting, a voice orb (tap to talk, replies and confirmations appear underneath), tasks and today on the left, London Visual Diary below, and a Projects button that opens a tile grid.
- **Classic** (`src/components/layout/sidebar.tsx`, `src/components/dashboard/`): the full dashboard with a collapsible sidebar.

`AppShell` picks the frame; the home page and `/projects` pick their content. Everything else (workspaces, tasks, calendar, inbox, approvals, settings, the Alfred panel) is shared, so a change there appears in both.

## Design system

- Tokens in `src/app/globals.css` (dark default, light alternative): surfaces, lines, text levels, an accent, project colours (`--p-*`) and status colours (`--status-*`).
- Project colours use an 8-slot categorical palette validated for colour-blind safety in both themes. Text never uses a project colour; colour always sits beside a label.
- Primitives in `src/components/ui/` (Radix-based dialogs, tabs, switches, tooltips, menus), charts in `src/components/shared/charts.tsx` (Recharts, single-series, hover tooltips).
- Container queries let the dashboard reflow when the Alfred panel is docked.

## Testing

`tests/` (Vitest) covers:

- every scripted assistant question and action (`assistant.test.ts`), including privacy exclusion and honest fallbacks;
- command behaviour, seed integrity, double-booking prevention and rolling dates (`commands.test.ts`);
- the API's cross-site guard (`request-guard.test.ts`).

Run `npm run check` (types, lint, tests) after any change.

## Desktop app (Mac and Windows)

`npm run desktop-app` (`scripts/desktop-app.mjs`) picks the right version for the computer.

**Mac:** it compiles a small AppleScript app (`scripts/desktop/Alfred.applescript`) with Alfred's icon. Opening it runs `scripts/desktop/alfred-launch.sh start`, which installs dependencies if missing, rebuilds when the code is newer than the last build, serves the production build on `127.0.0.1:3210`, and opens one Chrome app window (falling back to the default browser). Quitting the app runs `stop`, which closes that window and stops the server.

**Windows:** it compiles `Alfred.exe` from `scripts/windows/AlfredLauncher.cs` with the C# compiler built into Windows (.NET Framework 4, so C# 5 syntax only), then adds Desktop and Start-menu shortcuts that run `Alfred.exe --project <folder>`. Each launch installs dependencies if missing, rebuilds when the code changed, starts `next start` on `127.0.0.1:3210` with no console window (output goes to a log file via `scripts/windows/alfred-log.cjs`), and opens an Edge app window with its own profile (Chrome, then the default browser, as fallbacks). A small "Starting Alfred" window shows progress. The launcher watches the browser profile's `lockfile` and stops the server a few seconds after the last Alfred window closes. A second launch while Alfred is running just opens another window. `Alfred.exe --stop` stops everything.

## Windows installer

`npm run package:windows` (`scripts/windows/package.mjs`) makes a self-contained copy for people who won't develop Alfred:

1. `next build` with `ALFRED_STANDALONE=1`, which switches on Next's `output: "standalone"` (a minimal server plus only the `node_modules` files it needs).
2. Assembles `dist/windows/app`: the standalone server, `.next/static`, the docs (read by the Handover page), `alfred-server.cjs`, `node.exe` for Windows (downloaded from nodejs.org and checked against its published SHA-256) and `Alfred.exe`. It strips `data/` and `.env*` files, and stops if any secret from the local `.env` files appears in the bundle.
3. Compiles `scripts/windows/alfred.iss` with Inno Setup into `dist/Alfred-Setup-<version>.exe`: a per-user install in `%LOCALAPPDATA%\Programs\Alfred` with no administrator prompt.

The installed `Alfred.exe` starts `node\node.exe alfred-server.cjs`, which sets `ALFRED_DATA_DIR` to `%APPDATA%\Alfred` (the store and voice cache honour it), loads optional keys from `%APPDATA%\Alfred\alfred.env`, forces `127.0.0.1`, and then runs Next's `server.js`. Updates and uninstalls keep that folder.

Steps 2 (the launcher) and 3 need Windows, so `.github/workflows/windows-installer.yml` runs everything on a GitHub Windows machine on each push to `main`, then `scripts/windows/smoke-test.mjs` installs the result silently, checks pages, the assistant, the API guard and data location, uninstalls it, and tests the project-folder mode (including a rebuild). Version tags (`v*`) attach the installer to a GitHub Release.

## API safety

All API routes call `rejectUnsafeRequest()` (`src/server/request-guard.ts`). It refuses requests that browsers mark as coming from another site (`Sec-Fetch-Site`/`Origin`), and data-changing routes also require a JSON body. This stops other web pages from approving actions or resetting data behind your back.
