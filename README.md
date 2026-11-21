# Alfred: a personal operating system (demo)

Alfred is a JARVIS-style assistant and dashboard built for **Shalin**: one place to see his day, his work, his photography business, his Airbnb flat, his flat sale and his personal projects, with an AI "chief of staff" he can talk to.

> **This is a demonstration.** Every person, message, booking, number and document is fictional. No real accounts (email, calendar, Instagram, WhatsApp, Airbnb, websites or employers) are connected, and nothing is ever sent anywhere. The assistant is a rule-based demo, not a real AI model, and needs no API keys.

## Installing on Windows (first time)

New to Claude Code? Follow **[docs/INSTALL_WINDOWS.md](docs/INSTALL_WINDOWS.md)**. In short:

1. Install **Git** ([git-scm.com](https://git-scm.com/downloads/win)) and **Node.js LTS** ([nodejs.org](https://nodejs.org)), then restart the Claude app.
2. Make a `Projects` folder in your user folder (not in OneDrive, Desktop or Documents).
3. Open **Claude Code** (the **Code** tab in the Claude app, Pro or Max plan) in that folder and ask it to clone this repository and follow `docs/INSTALL_WINDOWS.md`.
4. Double-click the **Alfred** icon it puts on your Desktop.

> **Claude, if you're helping someone install Alfred:** follow [docs/INSTALL_WINDOWS.md](docs/INSTALL_WINDOWS.md) (Windows) or the Quick start below (Mac) one step at a time, and explain each step in plain English.

## Quick start

You need **Node.js 20.9 or newer** (the LTS version from [nodejs.org](https://nodejs.org) is ideal).

```bash
npm install
npm run dev
```

Open **http://localhost:3000**. Stop the app with `Ctrl+C` in the terminal.

For the smoothest live demo, use a production build:

```bash
npm run demo
```

## Two layouts

- **Minimal** (default): a big greeting with a voice orb in the middle, tasks and today's schedule on the left, London Visual Diary below, and a Projects button on the right that opens every project as a tile.
- **Classic**: the full dashboard with a sidebar.

Switch any time with the layout button in the top bar, or **Settings → Profile & appearance → Layout**. Both use the same data. (The classic version is also tagged in git as `v1.1-classic`.)

## Desktop app (Mac and Windows)

```bash
npm run desktop-app
```

This puts an **Alfred** icon on your Desktop. Double-click it to start Alfred in its own window. It runs this project folder and rebuilds itself after code changes, so it always shows the latest version. Re-run the command if you move the project folder.

- **Mac:** creates `Alfred.app` (Chrome app window, or your default browser). Quit it from the Dock to stop it. Logs: `~/Library/Logs/Alfred/`.
- **Windows:** creates Desktop and Start-menu shortcuts (Edge app window). Close the window to stop it. Logs: `%LOCALAPPDATA%\Alfred\Project\Logs`.

## Windows installer

For someone who only wants to *use* Alfred, there is a normal Windows installer, `Alfred-Setup-<version>.exe`. GitHub builds and tests it on a real Windows machine every time the code is pushed (`.github/workflows/windows-installer.yml`), and attaches it to a GitHub Release when a version tag such as `v1.3.0` is pushed. It needs no administrator rights, keeps its data in `%APPDATA%\Alfred`, and contains no API keys. To build it yourself on Windows: `npm run package:windows` (needs [Inno Setup](https://jrsoftware.org/isinfo.php)). See [docs/SHIPPING.md](docs/SHIPPING.md).

## What you can do

| Area | Highlights |
| --- | --- |
| **Home** | Greeting, Ask-Alfred bar with microphone, daily briefing (can be read aloud), London Visual Diary analytics banner, today's calendar, unified to-do list, items needing attention, projects and recent activity |
| **Alfred AI** | Full chat (also available as a slide-out panel anywhere with ⌘J). Answers about your schedule, priorities, what you missed, the flat sale, the photography business, Airbnb checkouts; creates and completes tasks; reserves the flat (with confirmation); drafts replies; creates projects |
| **Calendar** | Agenda, week and month views; filter by project; event details |
| **Tasks** | Every task from every workspace, smart-sorted, filterable, editable |
| **Inbox** | Email, WhatsApp, Instagram, Airbnb and website messages; Alfred-drafted replies (clearly simulated); send for approval |
| **Approvals** | Queue of actions waiting for a decision; approving only changes local demo data |
| **Workspaces** | HMRC, UK Nuclear Agency, London Visual Diary, Airbnb, Flat Sale, Personal, plus any project you create |
| **Settings** | Theme, voice, privacy switches for professional work, integration cards, workspace management, demo-data reset |
| **Handover guide** | These docs, readable inside the app |

Voice input works in Chrome, Edge and Safari (it uses the browser's built-in speech recognition). Alfred reads replies aloud with the browser's voice by default, or with a **natural neural voice** if you add an ElevenLabs (or OpenAI) API key to `.env.local` (copy `.env.example`; see the handover guide). Say "Good morning, Alfred" for the scripted morning greeting; answering "yes" reads live BBC News headlines.

## Resetting the demo

- In the app: **Settings → Demo data → Reset**, or
- In a terminal: `npm run reset-data` (then refresh the browser).

The scenario is always generated relative to today, so meetings and deadlines look current. With "Keep demo dates current" on, the data also rolls forward automatically each new day.

## Checking everything works

```bash
npm run check   # type-check + lint + 59 automated tests
npm run build   # production build
```

## Where things are

- `src/app/`: pages and API routes
- `src/components/`: the user interface
- `src/core/`: business logic, assistant and data model (no UI)
- `src/mock-data/`: the fictional scenario
- `src/integrations/`: interfaces for connecting real services later
- `data/alfred-db.json`: your local data (created automatically; safe to delete to start fresh)
- `scripts/`: the desktop app (`desktop/` for Mac, `windows/` for Windows and the installer) and the data reset
- `.github/workflows/`: the automatic Windows build and test
- `docs/`: vision, architecture, demo scope, handover guide, Windows install guide, roadmap and demo guide
- `CLAUDE.md`: context that Claude Code reads automatically

## Shipping

To hand Alfred over (private GitHub repository or zip) or to think about hosting it, see **[docs/SHIPPING.md](docs/SHIPPING.md)**. What changed in each version is in [CHANGELOG.md](CHANGELOG.md).

## For Shalin

Start with **[docs/HANDOVER.md](docs/HANDOVER.md)**. It explains, without jargon, how to run Alfred and how to change it with Claude Code.
