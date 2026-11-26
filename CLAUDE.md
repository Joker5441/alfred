# CLAUDE.md: context for Claude Code

Read this first in every session. It explains what Alfred is, who it belongs to, and the rules that keep it working.

## What this project is

**Alfred** is a personal operating system with an AI "chief of staff", inspired by JARVIS. It gives one person a single dashboard for their work, side businesses, property and personal projects, plus an assistant they can talk to (by typing or by voice).

- **Owner:** Shalin. He is the long-term owner and decision-maker for this project.
- **Origin:** the first version (v1.0, a demo) was built by Shalin's nephew with Claude Code, to show what's possible.
- **Shalin is not a professional developer.** Explain things in plain English, avoid jargon (or define it), make small changes, and tell him how to check each change in the browser.
- **Shalin uses a Windows laptop** (Alfred was first built on a Mac). Give Windows instructions (File Explorer, the Start menu, `%LOCALAPPDATA%` paths) unless he says otherwise. Claude Code on Windows runs commands in Git Bash.
- **The requirements are not fixed.** The six starting workspaces (HMRC, UK Nuclear Agency, London Visual Diary, Airbnb, Flat Sale, Personal) are examples. Shalin is expected to rename, remove, add and redefine anything. When a request conflicts with this file, Shalin's request wins; update this file to match.

## The most important rule: demo vs real

**Everything in Alfred is currently fictional and simulated.**

- All people, emails, bookings, analytics, documents and prices are invented demo data (`src/mock-data/`). Organisation names such as "HMRC" or "UK Nuclear Agency" are illustrative labels only.
- **No real accounts are connected.** No email, calendar, Instagram, WhatsApp, Airbnb, website or employer system is accessed.
- "Sending", "publishing", "blocking dates" and "changing prices" only update Alfred's local data file, and the UI says so ("Simulated").
- The assistant is a **rule-based demo** (`src/core/assistant/mock/`), not an AI model. It understands a defined set of requests and must say so when it can't help. It must never invent facts that aren't in the data.

Never blur this line. Don't label something "connected" or "sent" unless it really is. When a real integration is added, keep the "Demo data" labels on everything that is still fictional.

## How to run it

```bash
npm install          # first time only
npm run dev          # start at http://localhost:3000 (stop with Ctrl+C)
npm run check        # type-check + lint + tests: run after every change
npm run build        # production build
npm run demo         # build and start in production mode (smoothest for demos)
npm run reset-data   # restore the original fictional scenario
npm run desktop-app  # Alfred icon on the Desktop (Mac: Alfred.app; Windows: shortcuts to Alfred.exe)
npm run package:windows  # (Windows + Inno Setup) build dist/Alfred-Setup-<version>.exe; GitHub Actions does this on every push
```

Node.js 20.9+ is required (24 LTS recommended). No API keys are needed.

## Setting Alfred up on a new computer

When someone has just cloned Alfred, or asks you to install it or "get it running", follow `docs/INSTALL_WINDOWS.md` (Windows) or the README's Quick start (Mac). In short:

1. Check `node -v` (20.9+) and `git --version`. If Node.js is missing, ask them to install the LTS from nodejs.org (or run `winget install OpenJS.NodeJS.LTS` on Windows), then restart the Claude app so it sees the new PATH.
2. `npm install` (a few minutes), then `npm run check`.
3. `npm run desktop-app`, then tell them to double-click **Alfred** on the Desktop. The first start takes a minute or two because it builds Alfred.
4. For a quick look instead: `npm run dev` in the background, then http://localhost:3000.

Explain each step in plain English before running it, say what they'll see, and keep the project out of OneDrive-synced folders (Desktop, Documents).

## Architecture in one minute

```
Browser (React UI) ──dispatch(command)──▶ /api/commands ──▶ executeCommand() ──▶ data/alfred-db.json
        ▲                                                         (pure business logic)
        └──────────── updated state comes back ◀──────────────────────────┘

Chat ──▶ /api/assistant ──▶ provider (mock today, Claude later) ──▶ queries + commands
```

- **One state object** (`AlfredState` in `src/core/types.ts`) holds everything. It is stored in `data/alfred-db.json` (created automatically, git-ignored).
- **Commands are the only way data changes.** Every change (completing a task, approving an action, creating a project) is a validated command in `src/core/commands/`. The same code runs in the browser (instant UI) and on the server (saved to disk).
- **Queries** (`src/core/queries.ts`) answer questions about the state. The dashboard, workspaces and assistant all use them, so answers always match the screen.
- **Privacy scoping** (`src/core/privacy.ts`): when professional work is switched off, `scopeState()` removes that data before the dashboard or assistant sees it.
- **Approvals:** anything that would affect the outside world is an Approval wrapping a command. Approving runs the command locally.
- **Integrations** (`src/integrations/`) define the interfaces future real connectors must implement. Today only mocks exist.

Full details: `docs/ARCHITECTURE.md`.

## Where things live

| Path | What's there |
| --- | --- |
| `src/app/` | Pages (routes) and API endpoints. Keep pages thin. |
| `src/components/` | UI. `ui/` primitives, `shared/` reusable pieces, `dashboard/` (classic home), `minimal/` (minimal home, top bar, project tiles), `alfred/` (chat), `workspaces/` (one folder per workspace type), `layout/` (shell, sidebar, layout toggle). |
| `src/core/` | Framework-free business logic: types, commands, queries, briefing, privacy, dates, assistant. No React here. |
| `src/mock-data/` | The fictional scenario. Dates are relative to "today". |
| `src/config/` | App name, colours, icons, project templates. |
| `src/integrations/` | Integration interfaces, mock connectors, the Settings catalogue. |
| `src/server/` | File storage and assistant provider selection (server-only). |
| `src/store/` | Client state: data store, chat, dialogs. |
| `tests/` | Vitest tests for commands, assistant behaviour and the API guard. |
| `scripts/desktop/` | The macOS desktop app: launcher (`alfred-launch.sh`), app builder, AppleScript and icon. |
| `scripts/windows/` | The Windows app: `AlfredLauncher.cs` (Alfred.exe), `desktop-app.mjs`, the installer packager (`package.mjs`, `alfred.iss`), the installed app's server start-up (`alfred-server.cjs`) and the Windows smoke test. |
| `.github/workflows/` | `windows-installer.yml`: builds and tests the Windows installer on GitHub on every push. |
| `docs/` | Vision, architecture, scope, handover guide, roadmap, demo guide. |

## How to make common changes

- **Add a task/data action:** add a schema to `src/core/commands/schema.ts`, a handler in `src/core/commands/index.ts`, then call `dispatch({ type: ... })` from the UI. Add a test.
- **Teach Alfred a new question:** add an intent to `INTENTS` in `src/core/assistant/mock/intents.ts` (order matters: specific actions before broad topics), answer only from queries, and add a test in `tests/assistant.test.ts`.
- **Add a new specialised workspace:** add a value to `WorkspaceKind` (`src/core/types.ts`), create `src/components/workspaces/<name>/workspace.tsx`, register it in `src/components/workspaces/registry.tsx`. Projects created in the app use the generic, template-driven workspace.
- **Remove a starting workspace:** delete its project and records from `src/mock-data/` (or archive it in Settings → Workspaces), then run `npm run reset-data` and `npm run check`. Search the code for its id (e.g. `"nuclear"`) to remove special cases.
- **Change sample data:** edit the files in `src/mock-data/`, then `npm run reset-data`.
- **Connect a real service:** implement the matching interface in `src/integrations/types.ts`, store credentials in `.env.local` (server-only, never committed), sync into Alfred's records, keep outbound actions behind Approvals, and add disconnect/delete controls. Ask Shalin before connecting anything and check employer policies for work accounts.
- **Real Claude assistant:** implement `src/core/assistant/claude/index.ts` (currently a placeholder) with the `AssistantProvider` interface, using queries as tools and commands for actions (risky ones as proposals). The key goes in `ANTHROPIC_API_KEY` in `.env.local`. Never expose it to the browser. Never make paid API calls in tests.

## Keeping it maintainable

1. Run `npm run check` after every change; fix all errors before finishing.
2. Keep business logic in `src/core/` (testable, no React) and UI in `src/components/`.
3. Never put fake records inside components: data belongs in `src/mock-data/` or comes from the store.
4. Use the design tokens (`bg-surface`, `text-fg-2`, `border-line`, project colours via `src/config/colors.ts`). Don't hard-code hex colours in components.
5. Text never uses a project colour; pair a coloured dot/icon with a neutral label.
6. British English in all copy (colour, organise, £).
7. Small, reviewable changes. Suggest committing to git after each working step.

## Tech notes and gotchas

- **Next.js 16.4** (App Router, Turbopack). This version differs from older Next.js; when unsure about an API, read the bundled docs in `node_modules/next/dist/docs/` (see `AGENTS.md`). Route `params`/`searchParams` are Promises. **Cache Components is deliberately off**; the root layout calls `connection()` so every request reads fresh local data.
- **Tailwind CSS v4** via `@tailwindcss/turbopack` (no PostCSS config). Tokens are in `src/app/globals.css`.
- **lucide-react 1.x** has no brand logos (no Instagram/GitHub icons).
- **React hooks lint rules are strict** (no setState directly inside effects, no ref writes during render).
- **Rolling dates:** with Settings → "Keep demo dates current" on, the scenario shifts forward each new day (`src/server/store.ts`). Turn it off once real data is used.
- **Voice:** `useSpeechSynthesis()` (`src/hooks/use-speech.ts`) speaks through `/api/tts` (`src/server/tts.ts`: ElevenLabs or OpenAI, keys in `.env.local`, cached in `data/tts-cache`) and falls back to the browser voice. `src/core/speech.ts` makes text speakable ("09:30" → "half past nine"). Never put API keys in client code.
- **API keys at runtime:** Settings → **API keys** lets anyone enter service keys while Alfred is running. They're saved server-side in `data/secrets.json` (`src/server/secrets.ts`, git-ignored, never bundled) and read via `effectiveEnv()`; the browser only ever learns whether a key is configured, never its value. Precedence: saved (tab) > env (`.env.local`/`alfred.env`) > built-in default. `secrets.ts` ships a **built-in default ElevenLabs key** (a low-value, spend-capped key, added at Shalin's request) so the natural voice works out of the box — change or remove it there, not in `.env`.
- **Speech-to-text:** `useSpeechRecognition()` (`src/hooks/use-speech.ts`) prefers **ElevenLabs Scribe** via `/api/stt` (`src/server/stt.ts`, key server-side) when an ElevenLabs key is set — it records with `MediaRecorder` and posts the audio — and falls back to the browser's Web Speech API otherwise. The ElevenLabs key needs **speech-to-text permission**, not only text-to-speech, or `/api/stt` returns an error and the browser recogniser is used.
- **Morning greeting & news:** `morningGreeting()` in `intents.ts` follows Shalin's script; "yes" reads headlines from `src/server/news.ts` (BBC RSS by default, `NEWS_RSS_URL` to change). The demo scenario is tuned so there are exactly two tasks due today and 2 new followers overnight.
- **Two layouts:** `settings.uiStyle` is `"minimal"` (default: `src/components/minimal/`) or `"classic"` (sidebar + `src/components/dashboard/`). `AppShell`, the home page and `/projects` switch on it; every other page is shared. Shalin may want to delete one layout eventually. Ask before doing so. The classic UI is also tagged `v1.1-classic` in git.
- **New settings:** add them to `Settings` and `DEFAULT_SETTINGS`; `withDefaultSettings()` (`src/server/store.ts`) fills them into older data files automatically.
- **API safety:** every API route calls `rejectUnsafeRequest()` (`src/server/request-guard.ts`) so other websites can't drive Alfred. Keep that for any new route. The dev server still listens on the local network, so add sign-in before Alfred holds real data.
- **Notifications:** a notification's first link is its subject. Only completing or reviewing that record resolves it; other links are context.
- **Assistant actions:** intents that change data must ignore questions (`isQuestion()` in `intents.ts`). "Have I finished X?" answers, never ticks.
- **Desktop app (Mac):** `scripts/desktop/alfred-launch.sh` serves a production build on `127.0.0.1:3210` in a Chrome app window, rebuilding when code changes. Logs: `~/Library/Logs/Alfred/server.log`.
- **Desktop app (Windows):** `Alfred.exe` (`scripts/windows/AlfredLauncher.cs`, compiled by `launcher.mjs` with the C# compiler built into Windows, so keep it to C# 5 syntax) does the same in an Edge app window and stops the server when the last window closes. `--project <folder>` runs a checkout (what `npm run desktop-app` sets up); without it, it runs the installed app. Logs: `%LOCALAPPDATA%\Alfred\Project\Logs` (or `\App\Logs` for the installed app).
- **Windows installer:** `npm run package:windows` builds Next's standalone output (`ALFRED_STANDALONE=1`), bundles `node.exe`, and compiles `alfred.iss` with Inno Setup. The installed app keeps its data in `%APPDATA%\Alfred` (`ALFRED_DATA_DIR`) and reads optional keys from `%APPDATA%\Alfred\alfred.env`. The packager strips `data/` and `.env*` files and refuses to package if a secret from your `.env` files appears in the bundle. Keep the `/* turbopackIgnore: true */` hints on `path.join` calls that touch `data/` or the docs, or the build will copy local data into the package. GitHub Actions builds and smoke-tests the installer on Windows (`scripts/windows/smoke-test.mjs`).
- Dates: `ISODate` (`"2026-10-24"`) is a local calendar day; use helpers in `src/core/dates.ts`, never `new Date("2026-10-24")` directly.

## Working with Shalin

- Start by asking what he wants to achieve, not which files to change.
- Explain what you'll change before doing it, and what he should click to check it.
- Prefer reversible steps. Before big changes, suggest a git commit or a branch ("a safe copy").
- If a request would connect real accounts, send real messages or spend money (e.g. paid APIs), stop and confirm first.
