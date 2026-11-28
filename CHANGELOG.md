# Changelog

## 1.8.0 (28 Nov 2026)

- **Data safety.** A transient read error (antivirus, file locking) can no longer overwrite your saved data with the demo seed — Alfred retries, and if it still can't read the file it stops rather than resetting it.
- **The assistant is more careful.** It ignores plain "not"/"never" negations and status-check questions ("can you check if…?"); completing a task by project name stays in that project; "add a task to call the solicitor without delay" works again; "increase the rate by £20" adjusts the price rather than setting it to £20; "managing agent" picks the right person; project names now match whole words (an "AI" project no longer grabs "email" tasks); and "what HMRC meetings today?" stays within HMRC.
- **Edits and alerts.** Undo (and reopening) restores a task's alert; deleting a project clears alerts for the tasks it removes; sending a reply keeps a newer draft you've since saved; and the pricing field no longer turns 89.5 into 895.
- **Fewer state glitches.** Assistant replies no longer overwrite a change made at the same moment, and a failed save can no longer leave an un-saved change on screen.

## 1.7.0 (28 Nov 2026)

- **The assistant is more careful.** It no longer acts on negated instructions ("don't mark…", "I haven't finished…"), completes the task in the project you name, keeps "next week" to next week only, and reads "add … to my task list" with the right title.
- **Data fixes.** A one-night Airbnb price change now keeps the rest of an existing custom range; completing a task from its edit form (or deleting it) clears its alert; and a task from an excluded project can no longer be opened from a direct link.
- **Smaller fixes.** Rapid changes no longer briefly show stale data; voice input falls back to the browser if the speech service fails; a saved OpenAI voice key now takes effect over the built-in key; and a malformed assistant request returns a clean error instead of a server error.

## 1.6.0 (27 Nov 2026)

- **Welcome tour.** A friendly first-run guide introduces Alfred, flags that it's a safe demo, points out the main parts (including clicking into Projects) and Settings, explains API keys in plain English (and that the built-in voice key is temporary), and shows how to connect real services by shaping Alfred with Claude Code. Replay it any time from Settings → Profile & appearance.

## 1.5.0 (26 Nov 2026)

- **Voice input via ElevenLabs.** When an ElevenLabs key is set, Alfred transcribes what you say with ElevenLabs (speech-to-text), with the key kept on the server. Without a key it uses the browser's built-in recognition, as before — and voice input now works in Firefox too.

## 1.4.0 (26 Nov 2026)

- **API keys tab** (Settings → API keys): enter keys for the natural voice (ElevenLabs/OpenAI), the news feed and a future Claude brain while Alfred is running. Keys are saved privately on your computer and are never shown in the browser.
- The natural voice now works out of the box, with a built-in default that any key you enter overrides.

## 1.3.0 (17 Nov 2026)

- **Windows support.** A step-by-step guide for installing Alfred on a Windows laptop with Claude Code (`docs/INSTALL_WINDOWS.md`), written so Claude can walk a first-time user through it.
- **`npm run desktop-app` works on Windows**: Alfred icons on the Desktop and in the Start menu open Alfred in its own window, rebuilding it after code changes, just like the Mac app.
- **Windows installer** (`Alfred-Setup-<version>.exe`) for people who only want to use Alfred. GitHub builds and tests it on a real Windows machine on every push, and attaches it to a GitHub Release when a version tag is pushed.
- Saving is more reliable on Windows (it retries if antivirus briefly locks the data file).
- Production builds no longer copy local data or cached voice audio into the build output.

## 1.2.0 (17 Nov 2026)

- **Minimalist layout** (now the default): a large greeting, a voice circle to tap and talk, tasks and today's schedule on the left, London Visual Diary below, and project tiles behind a Projects button. The classic dashboard is still available from the top bar or Settings.
- **Natural voice** through ElevenLabs (or OpenAI) when an API key is in `.env.local`; otherwise the best British browser voice. Speech reads times, prices and dates naturally.
- **Morning greeting**: "Good morning, Alfred" replies with your schedule, tasks due and overnight followers, then offers the news; "yes" reads live BBC News headlines.
- Next.js upgraded to 16.4.6 (security fix).
- Shipping guide added (`docs/SHIPPING.md`).

## 1.1.0 (24 Oct 2026)

- macOS desktop app: `npm run desktop-app` puts an Alfred icon on the Desktop.
- Fixes from a code review: questions no longer change data, flat-sale questions get the right answers, notifications resolve correctly, past dates can't be booked, and the API refuses requests from other websites.

## 1.0.0 (24 Oct 2026)

- First demo: dashboard, six workspaces, unified calendar, tasks, inbox and approvals, the rule-based assistant with voice, privacy switches, the project builder and handover documentation. All data fictional.
