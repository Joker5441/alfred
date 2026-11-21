# Handover guide: making Alfred your own

Hi Shalin 👋

This is your guide to **Alfred**, the personal operating system your nephew built for you as a starting point. You don't need to understand how it's built to start changing it. You can ask **Claude Code** to do the work, in plain English, and this guide shows you how.

---

## 1. What you're getting

- A working app that runs on your own computer (in your web browser).
- A dashboard for your day, a to-do list across everything, a calendar, an inbox, an approvals queue, and a workspace for each part of your life.
- **Alfred**, an assistant you can type or speak to.
- Documentation that Claude Code reads automatically (`CLAUDE.md`), so it understands the project every time you open it.

**Important:** everything inside is **fictional demo data**. None of your real accounts are connected. Nothing is ever sent. The assistant follows rules rather than using real AI (yet). That's deliberate: it's safe to explore and change anything.

---

## 2. One-time setup (about 15 to 30 minutes)

**On Windows, follow [INSTALL_WINDOWS.md](INSTALL_WINDOWS.md).** It covers everything step by step, and Claude Code does most of the work.

On a Mac:

1. **Install Node.js** (the engine that runs Alfred): go to [nodejs.org](https://nodejs.org), download the **LTS** version, and install it like any other app.
2. **Install Claude Code**: follow the instructions at [claude.com/claude-code](https://claude.com/claude-code). You can use it in the Terminal, in the Claude desktop app, or in an editor like VS Code.
3. **Put the Alfred folder somewhere sensible**, e.g. `Documents/Alfred`. (You might receive it as a zip file or a GitHub link.)
4. **Open a terminal in that folder** and install Alfred's building blocks:
   ```bash
   npm install
   ```
   This downloads the libraries Alfred uses. It takes a minute or two and only needs doing once (or after big updates).

> 💡 Not sure how to "open a terminal in a folder"? Ask Claude: *"How do I open Terminal in my Alfred folder on a Mac?"*

---

## 3. Starting and stopping Alfred

### The easy way: the Alfred icon (Mac and Windows)

Run this once in the Alfred folder (or ask Claude Code to):

```bash
npm run desktop-app
```

An **Alfred** icon appears on your Desktop. Double-click it to start Alfred in its own window. The first launch takes a minute or two while it prepares; after that it's quick. When Claude Code changes the code, Alfred notices and rebuilds itself next time you open it. If you move the Alfred folder, run the command again.

- **Mac:** drag the icon to your Dock if you like. To stop Alfred, quit it from the Dock (right-click → Quit).
- **Windows:** Alfred is also in the Start menu (right-click it there → **Pin to taskbar**). To stop Alfred, close its window.

### The terminal way

Start it:

```bash
npm run dev
```

Then open **http://localhost:3000** in Chrome, Edge or Safari. ("localhost" just means "this computer".)

Stop it: click in the terminal and press **Ctrl + C**.

Tip: Chrome or Edge give the best voice experience. Click the microphone and say *"Good morning, Alfred"*.

---

## 4. A quick tour

| Where | What to try |
| --- | --- |
| **Home** | Read the briefing (or press *Read briefing aloud*). Tick off a task. Click a calendar item. |
| **Ask Alfred** (top right, or ⌘J) | *"What should I prioritise?"*, *"When is the next Airbnb checkout?"*, *"What's holding up the flat sale?"* |
| **Projects** (sidebar) | Each workspace has tabs: analytics, clients, bookings, documents, risks… |
| **Inbox** | Open a message and press *Draft reply with Alfred*. Drafts are never sent. |
| **Approvals** | Approve or reject actions Alfred prepared. Approving only changes the demo data. |
| **Settings** | Switch professional work off and watch HMRC disappear from Alfred entirely. |

Alfred has **two layouts**. *Minimal* (the default) is a big greeting and a voice circle you tap to talk to Alfred, with your tasks and today's schedule on the left and a Projects button on the right. *Classic* is the full dashboard with a sidebar. Switch with the layout button in the top bar or in **Settings**.

To start fresh at any time: **Settings → Demo data → Reset**.

---

## 5. Changing Alfred with Claude Code

Open your terminal in the Alfred folder and type:

```bash
claude
```

Claude Code starts and automatically reads `CLAUDE.md`, so it knows what Alfred is and how to work on it safely. Then just describe what you want.

### Good first prompts

**Understanding**
- *"Explain how Alfred is organised, in simple terms, as if I've never coded."*
- *"What happens, step by step, when I tick off a task?"*
- *"Which parts of Alfred are real and which are simulated?"*

**Changing the look**
- *"Make the greeting on the home page bigger and add my favourite quote underneath."*
- *"Change Alfred's accent colour to a deep green."*
- *"Make light mode the default."*

**Changing the projects**
- *"Remove the UK Nuclear Agency workspace completely."*
- *"Rename 'Flat Sale' to 'Selling Bermondsey flat' everywhere."*
- *"Add a workspace for my marathon training with a weekly plan and a progress chart."*

**Changing the sample data**
- *"Change the Airbnb flat's nightly price to £160 and the cleaner's name to Ana."*
- *"Replace the demo London Visual Diary clients with five new example clients."*

**Teaching Alfred**
- *"Teach Alfred to answer 'How much did the Airbnb earn last month?'"*
- *"When I say 'goodnight Alfred', give me a summary of tomorrow."*

**Bigger ideas**
- *"Read the Morning News project's specification and propose a plan for building it."*
- *"Plan how we could connect my Google Calendar safely, read-only, step by step."*

### Tips for working with Claude Code

- **One thing at a time.** Small requests work best. Check the result in the browser before asking for the next one.
- **Ask it to explain first** if you're unsure: *"Before changing anything, tell me what you'd do."*
- **Ask it to check its work:** *"Run the checks and fix anything that fails."* (That runs `npm run check`.)
- **If something looks wrong,** describe what you see: *"The calendar page is blank since your last change."*

---

## 6. Experimenting safely

Your working version is precious, so keep "save points":

- **Git** is a save-point system for code. Ask Claude:
  - *"Set up git for this project and save the current version as 'v1 demo'."*
  - *"Save a checkpoint called 'new colours'."* (a *commit*)
  - *"Undo everything since the last checkpoint."*
  - *"Make a separate copy to try something risky."* (a *branch*)
- **Demo data** can always be reset (Settings → Demo data → Reset, or `npm run reset-data`).
- **Back up the folder** (e.g. to iCloud or an external drive) before big changes.

---

## 7. Connecting real services (later)

When you're ready to use Alfred for real, connect **one service at a time**, starting with something read-only and low-risk such as your personal Google Calendar.

Things to know:

- Each service needs its own setup (a developer account, permissions, secret keys). Settings → Integrations shows what each would involve.
- Secret keys go in a file called `.env.local` and must **never** be shared or uploaded.
- **Work accounts (HMRC, UK Nuclear Agency):** check your employers' policies first. Many don't allow third-party tools to read work email or calendars.
- Keep anything that *sends*, *posts*, *pays* or *changes prices* behind the **Approvals** queue.
- A real version should have a "disconnect and delete my data" button for every connected account.

Prompt to start: *"I want to connect my Google Calendar read-only. Explain the steps and risks, then build it with me one step at a time."*

---

## 8. Giving Alfred a natural voice

Out of the box Alfred speaks with your browser's built-in voice (free, a little robotic). For a natural, human-sounding British voice:

1. Sign up at [elevenlabs.io](https://elevenlabs.io) (a paid plan from about $5/month is plenty) and create an **API key** in your profile settings.
2. In the Alfred folder, copy `.env.example` to a new file called `.env.local` and paste your key after `ELEVENLABS_API_KEY=`.
3. Quit and reopen Alfred (or restart `npm run dev`).
4. In **Settings → Alfred & voice**, check that *Voice engine* says "Natural" and press the ▶ button to hear it.

The default voice is **George** (warm, mature, British). To try **Daniel** (deeper, more formal), set `ELEVENLABS_VOICE_ID=onwK4e9ZLuTAKqWW03F9`. OpenAI voices work too: fill in `OPENAI_API_KEY` instead. Your key stays on your computer's server side and is never sent to the browser. Phrases Alfred has said before are cached in `data/tts-cache`, so repeats cost nothing. If the internet drops, Alfred falls back to the browser voice automatically.

## 9. The morning greeting and the news

Say **"Good morning, Alfred"** and Alfred replies in this format, using your real (demo) data:

> "Good morning, Sir. Today your schedule includes … with two tasks due today. London Visual Diary have gained 2 followers overnight. Would you like a rundown of the news?"

Say **"Yes"** and Alfred reads the latest headlines from **BBC News** (a free public feed, no account needed). To change how Alfred addresses you, go to **Settings → Alfred & voice → How Alfred addresses you**. To use a different news source, set `NEWS_RSS_URL` in `.env.local`. To change the wording, ask Claude Code: *"Change Alfred's morning greeting in src/core/assistant/mock/intents.ts so it also mentions…"*

## 10. Giving Alfred a real AI brain

Today Alfred's answers come from rules. To make it truly conversational, Claude Code can connect it to the **Claude API**:

1. Create an API key at [console.anthropic.com](https://console.anthropic.com). This is pay-as-you-go, separate from your Claude subscription.
2. Ask Claude Code: *"Implement the real Claude assistant provider described in CLAUDE.md, keeping the demo assistant as a fallback."*
3. Put the key in `.env.local` as `ANTHROPIC_API_KEY=…` and switch the provider in Settings.

Alfred has been designed for this: its data questions and actions are already separate building blocks the AI can use as "tools".

---

## 11. Words you'll hear

| Word | Meaning |
| --- | --- |
| **Claude Code** | Claude working directly on files in a folder: reading, editing and running things. |
| **Repository / repo** | The project folder, usually tracked with git. |
| **Commit** | A saved checkpoint of the code. |
| **Branch** | A separate copy of the code for experiments. |
| **localhost** | Your own computer acting as a website. |
| **npm** | The tool that installs libraries and runs commands like `npm run dev`. |
| **API** | A way for software to talk to another service (e.g. Google Calendar). |
| **API key** | A secret password for an API. Keep it private. |
| **MCP server** | A "plug" that lets Claude talk to another app (email, calendar…) during a conversation. |
| **Component** | A reusable piece of the screen (a card, a button, a chart). |
| **Mock / demo data** | Made-up data used to show how something works. |

---

## 12. If something goes wrong

1. Read the error in the terminal and paste it to Claude: *"I got this error, please fix it:"* If you use the Alfred icon, ask Claude to read Alfred's logs instead (Windows: `%LOCALAPPDATA%\Alfred\Project\Logs`; Mac: `~/Library/Logs/Alfred`).
2. Stop and restart Alfred (close its window or Ctrl + C, then start it again).
3. Reset the demo data: `npm run reset-data`.
4. Go back to your last checkpoint: *"Restore the last commit."*
5. Last resort: delete the `node_modules` folder and run `npm install` again.

Enjoy making Alfred yours. It's meant to grow with you.
