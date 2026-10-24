# Suggested roadmap

A possible path from demo to daily driver. **It's a suggestion, not a plan of record**: Shalin decides the order, and can skip, reshape or replace any of it. Each step is sized to be done with Claude Code in small, testable pieces.

## Phase 0: make it yours (days)

- Rename, remove or add workspaces to match real life (e.g. drop the placeholder UK Nuclear Agency workspace).
- Replace the fictional scenario with realistic (still non-sensitive) examples, or start from empty.
- Adjust the look: colours, layout, what the dashboard shows first.
- Set up git checkpoints and a backup routine.

## Phase 1: real AI and memory

- **Claude assistant provider:** implement `src/core/assistant/claude` using the Anthropic API, with Alfred's queries as tools and commands as actions (risky ones still need confirmation). Keep the rule-based assistant as an offline fallback.
- **Persistent memory:** store conversations and learned preferences on the server ("prefers briefings under a minute", "Maria is the usual cleaner").
- **Routines:** scheduled briefings and weekly summaries.

## Phase 2: first real integrations (read-only)

1. **Calendar:** Google Calendar (personal) via OAuth, read-only, synced into Alfred's events.
2. **Email:** Gmail read-only: bring important messages into the Inbox and link them to projects.
3. **Website analytics:** connect the London Visual Diary site's analytics tool (read-only).
4. **Instagram insights:** business account metrics via Meta's API.

Each one: server-side credentials, a "Disconnect & delete data" control, and clear labels showing what's real.

## Phase 3: careful write actions

- Draft-and-send email replies after approval (via the `OutboundGateway`).
- **Airbnb:** read bookings via the listing's iCal export first; pricing and blocking only through an approved channel manager, always via Approvals.
- **Website management:** publish approved page changes through the website platform's API or a reviewed pull request.
- WhatsApp Business messages (business use only; personal WhatsApp has no official API).

## Phase 4: voice and presence

- More natural voices (e.g. a neural text-to-speech service).
- Push-to-talk on phone (installable web app) and optional wake word ("Hey Alfred") with on-device detection.
- Morning routine mode: greeting, briefing, news (see the Morning News project).

## Phase 5: Alfred builds with Claude Code

- From a project's specification, Alfred prepares a Claude Code task on a separate branch.
- Shalin reviews a preview, then approves the merge.
- Start with low-risk additions (a new chart, a new section), then grow.

## Phase 6: security, permissions and deployment

- Sign-in (even for one user), encrypted storage of tokens and data.
- Per-integration permissions and audit log (the Activity feed is the starting point).
- Move from the JSON file to a database (SQLite → Postgres) when needed.
- Optional hosting (e.g. a private server or Vercel) so Alfred is reachable from a phone, with proper authentication.
- Regular backups and a data-export button.

## Always

- Keep `npm run check` green and add tests for new behaviour.
- Keep simulated things labelled.
- Check employer policies before connecting any work system.
