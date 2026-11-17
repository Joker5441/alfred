# Shipping Alfred

How to hand Alfred over to Shalin, and what to know before ever putting it online.

## The short answer

**Ship it as code that Shalin runs on his own Mac.** That is what Alfred is built for: one person, one computer, a local data file, and Claude Code to keep developing it. Use a **private GitHub repository** (best) or a **zip file**.

**Don't put it on a public website yet.** Alfred has no sign-in, so anyone with the link could read and change everything and use up the voice credits. It also stores its data in a local file, which hosts such as Vercel or Netlify throw away between requests. See "If you want it online later" below.

---

## Option A: private GitHub repository (recommended)

Keeps the full history, so Shalin (and Claude Code) can see every change and roll back safely.

**You, once:**

1. On [github.com](https://github.com/new), create a **private** repository called `alfred`. Don't add a README, licence or `.gitignore` (the project already has them).
2. In the Alfred folder, connect it and upload everything, including the version tags:
   ```bash
   git remote add origin https://github.com/YOUR-USERNAME/alfred.git
   git push -u origin main --tags
   ```
3. In the repository's **Settings → Collaborators**, invite Shalin.

Your `.env.local` (with your ElevenLabs key) and your local demo data are excluded automatically by `.gitignore`, so they never leave your computer.

## Option B: zip file

Send `Alfred-v1.2.0.zip` by AirDrop, email or Google Drive. It was made with `git archive`, so it contains the project and nothing private: **no API keys, no local data, no `node_modules`**. It doesn't include the git history. Shalin can start fresh with *"Set up git for this project"* in Claude Code.

To make a new zip after future changes (run in the Alfred folder):

```bash
git archive --format=zip --prefix=alfred/ -o ~/Desktop/Alfred.zip HEAD
```

---

## Shalin's setup (either option)

1. Install **Node.js LTS** from [nodejs.org](https://nodejs.org) and **Claude Code** from [claude.com/claude-code](https://claude.com/claude-code).
2. Get the code: `git clone https://github.com/YOUR-USERNAME/alfred.git` (Option A), or unzip the file (Option B).
3. In the Alfred folder:
   ```bash
   npm install
   cp .env.example .env.local
   npm run desktop-app
   ```
4. Optional natural voice: put an ElevenLabs API key after `ELEVENLABS_API_KEY=` in `.env.local` (his own account is best, since usage is billed to whoever owns the key). Without a key, Alfred uses the free browser voice.
5. Double-click **Alfred** on the Desktop. The first launch takes about a minute.

Then he opens Claude Code in the folder (`claude`) and starts with `docs/HANDOVER.md`.

---

## Using ChatGPT to help

ChatGPT (including its Codex coding agent) reads `AGENTS.md`, which points it to `CLAUDE.md` and this file. A good prompt to start with:

```
I'm handing over a Next.js 16 app called Alfred (a demo personal assistant) to my uncle.
First read AGENTS.md, CLAUDE.md and docs/SHIPPING.md.
Help me ship it using Option A (private GitHub repository) from docs/SHIPPING.md.
Rules: never commit .env.local or any API key; don't deploy it to a public host;
keep all data fictional; run `npm run check` and `npm run build` after any change.
```

---

## If you want it online later

This is a bigger job. Do these first:

1. **Add sign-in.** At minimum a password, using a Next.js `proxy.ts` (Next.js 16's name for middleware). Without it the whole app and API are public.
2. **Fix storage.** Either move from `data/alfred-db.json` to a database, or use a host with a persistent disk (for example Railway, Render or Fly.io with a volume). Serverless hosts lose the file.
3. **Set secrets on the host**, such as `ELEVENLABS_API_KEY`, as environment variables in the host's dashboard. Never put them in code.
4. **Use HTTPS**, which every host above provides. Browsers only allow the microphone on secure sites.
5. **Real data needs more:** permissions, a way to disconnect accounts, and data deletion (see `docs/ROADMAP.md`).

A good prompt for Claude Code when the time comes: *"Prepare Alfred for hosting on Railway with a password and persistent storage. Explain each step first."*
