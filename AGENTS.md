<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project context (for any coding agent)

This is **Alfred**, a demo personal assistant built for Shalin. The full context, rules and commands are in `CLAUDE.md`. It was written for Claude Code, but it applies to every coding agent, so read it before changing anything.

- All data is fictional and no real accounts are connected. Keep it that way unless the owner asks.
- Never commit `.env.local` or any API key.
- Run `npm run check` and `npm run build` after every change.
- Shipping and hosting guidance: `docs/SHIPPING.md`. Installing on Windows: `docs/INSTALL_WINDOWS.md`.
