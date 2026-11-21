# Demo scope: what's real, what's simulated, what's next

Alfred v1.0 is a **demonstration**. This page draws a clear line between what genuinely works, what is simulated, what is planned and what was deliberately left out.

## ✅ Functional (really works, on local demo data)

| Capability | Notes |
| --- | --- |
| Dashboard | Greeting, briefing, schedule, unified to-dos, attention items, projects, activity, London Visual Diary banner, all computed live from the data |
| Unified tasks | Create, edit, complete, reopen, delete; smart priority/due-date ordering; filters and grouping |
| Calendar | Agenda, week and month views; project filters; event details; Airbnb check-ins/outs derived from bookings |
| Inbox | Filters, read/reviewed status, linked records, Alfred-drafted replies, save draft, send for approval |
| Approvals | Approve/reject; approving runs the underlying change on local data |
| Workspaces | Six specialised workspaces plus template-driven workspaces for new projects |
| Project builder | 4-step wizard, templates, sections, capability ideas; new project appears in navigation instantly |
| Claude Code specification | Generated from the project's description, goals and tasks; copy or download as Markdown |
| Airbnb availability | Real availability checks against booking records; blocking dates prevents double-booking |
| Privacy switches | Excluding professional work removes it from summaries **and** from everything the assistant can see |
| Persistence | All changes saved to `data/alfred-db.json` and survive refreshes and restarts |
| Rolling dates & reset | Scenario stays current each day; one-click reset |
| Demo assistant | ~30 supported request types answered from the data; safe actions executed; risky actions need confirmation; honest fallback |
| Voice | Browser speech-to-text (Chrome/Edge/Safari); natural neural voice via ElevenLabs/OpenAI when an API key is added (otherwise the best British browser voice) |
| Morning greeting & news | "Good morning, Alfred" gives the scripted greeting from live demo data; "yes" reads real BBC News headlines (public RSS feed, the only live data source) |
| Themes & layout | Dark (default) and light; responsive down to phone width; collapsible sidebar; ⌘K command palette; ⌘J assistant |
| Tests | 59 automated tests for commands, assistant behaviour, voice, news, API safety and Windows settings, plus an automatic Windows install-and-run check on GitHub |
| Desktop app (Mac and Windows) | `npm run desktop-app` puts an Alfred icon on the Desktop: double-click to start in its own window; quit from the Dock (Mac) or close the window (Windows) to stop |
| Windows installer | `Alfred-Setup-<version>.exe`, built and tested on Windows by GitHub Actions; per-user install, no administrator rights, data in `%APPDATA%\Alfred` |

## 🎭 Simulated (looks real, but nothing leaves the computer)

| Simulated action | What actually happens |
| --- | --- |
| Sending an email / WhatsApp / Airbnb reply | The reply is added to the message thread marked "Simulated, not actually sent" |
| Publishing a website change | The change is marked "Published (simulated)"; londonvd.com is never accessed |
| Scheduling an Instagram post | The post status changes locally; nothing is posted |
| Blocking Airbnb dates / changing prices | Only Alfred's demo calendar and price list change |
| Instagram & website analytics | Generated fictional numbers, labelled "Demo data" |
| Integrations (Gmail, Outlook, calendars, Instagram, WhatsApp, Airbnb, website, Claude) | Cards explain how connecting would work; status is "Demo data" or "Not connected" |
| "Build with Claude Code" | Alfred writes the specification; it does **not** run Claude Code or deploy anything |
| AI understanding | The demo assistant uses rules, not a language model; unusual phrasings may not be understood |

## 🛣️ Planned (see ROADMAP.md)

- Real Claude assistant (provider interface ready; implementation not built)
- Read-only Google Calendar, then email integration
- Persistent assistant memory and conversation history on the server
- Real Instagram/website analytics
- Airbnb data through an approved channel (iCal import or a channel manager)
- Always-listening "Hey Alfred" wake word and a more natural voice
- Alfred-orchestrated Claude Code builds for new project capabilities
- Accounts, permissions, encryption and deployment beyond one laptop

## 🚫 Intentionally excluded from the prototype

- Any connection to real accounts or real personal data
- Sending messages, posting, publishing, payments or bookings in the real world
- Accessing or scraping londonvd.com or any employer system
- Real, sensitive or classified work content (the professional workspaces are generic placeholders)
- Paid API calls or API keys of any kind
- User accounts, multi-user access and cloud hosting
- Autonomous code generation from inside the app

## Known limitations

- The demo assistant understands the phrasings in its intent list; it will say when it doesn't understand.
- Voice input depends on the browser (not available in Firefox or some embedded browsers).
- Chat history is stored per browser (localStorage), not on the server.
- With rolling dates on, *all* dates shift each day, including your own changes. Turn it off when using real data.
- Single user, single computer: the JSON file isn't designed for several people editing at once.
