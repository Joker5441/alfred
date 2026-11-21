# Installing Alfred on Windows (first time)

This guide takes you from nothing to Alfred running on your Windows laptop, with Claude Code ready to change it whenever you like. Allow about 30 minutes, most of it waiting for downloads. You don't need to know how to code.

> **Claude, if you're walking someone through this:** go one step at a time, wait for them to say each step worked, and tell them what they should see. Steps 1 to 5 are done by hand. From step 6, Claude Code is open in their folder and can run the commands itself (see "For Claude: the commands" at the end).

## What you need

- A **Windows 10 or 11** laptop, connected to the internet.
- The **Claude app** on a paid plan (Pro or Max). Claude Code, the part of Claude that can work on your computer, is included.
- A **GitHub account** that can see Alfred. GitHub is the website where Alfred's code is kept. If you were sent an invitation email from GitHub, click **Accept invitation** first.

---

## Step 1: Install Git

Git downloads Alfred from GitHub and keeps a history of every change. Claude Code needs it on Windows.

1. Go to [git-scm.com/downloads/win](https://git-scm.com/downloads/win) and download **Git for Windows** (64-bit).
2. Open the downloaded file and click **Next** on every screen, keeping the suggested options, then **Install** and **Finish**.

## Step 2: Install Node.js

Node.js is the engine that runs Alfred.

1. Go to [nodejs.org](https://nodejs.org) and download the **LTS** version for Windows (the `.msi` installer).
2. Open it and click **Next** through the screens, keeping the suggested options.
3. On the "Tools for Native Modules" screen, **leave the box unticked**. Alfred doesn't need those extra tools.
4. Click **Install** (say **Yes** if Windows asks for permission), then **Finish**.

## Step 3: Restart the Claude app

Claude only notices newly installed programs when it starts. Quit Claude completely, not just its window: use **File → Exit** in Claude's menu (☰, top left), or right-click the Claude icon by the clock and choose **Quit**. Then open Claude again. If you're not sure it fully closed, restarting the laptop does the same job.

## Step 4: Make a Projects folder

1. Open **File Explorer** and click your user folder (`C:\Users\<your name>`). If you can't see it, type `%USERPROFILE%` into the address bar and press Enter.
2. Make a new folder there called **Projects**.

Keep Alfred out of Desktop, Documents and OneDrive. Alfred contains tens of thousands of small files, and OneDrive syncing them slows everything down.

## Step 5: Open Claude Code in that folder

1. In the Claude app, switch to **Code** (Claude Code). If you can't see it, update the Claude app and check that you're on a Pro or Max plan.
2. When it asks which folder to work in, choose the **Projects** folder from step 4.

Claude Code asks before it runs a command or changes a file. Read what it wants to do and click **Allow** when you're happy.

## Step 6: Ask Claude Code to install Alfred

Paste this into Claude Code, with the GitHub link you were sent in place of `<GitHub link>`:

```
Please install Alfred for me. Clone <GitHub link> into this folder, then follow its docs/INSTALL_WINDOWS.md: install the libraries, run the checks and set up the Alfred icon on my Desktop. Explain each step in plain English before you do it.
```

What you'll see:

- **A GitHub sign-in window** (if Alfred's repository is private). Click **Sign in with your browser**, sign in to GitHub and click **Authorize**. Windows remembers this, so it's only needed once.
- **Installing the libraries** takes 2 to 5 minutes.
- **The checks** (`npm run check`) end with a line like `Tests 59 passed`.
- **An "Alfred" icon** appears on your Desktop and in the Start menu.

## Step 7: Start Alfred

Double-click **Alfred** on your Desktop. A small "Alfred" box appears while it gets ready. The very first time it says *Preparing Alfred for the first time*, which takes a minute or two. Then Alfred opens in its own window.

- **To stop Alfred:** close its window.
- **To pin it to the taskbar:** right-click **Alfred** in the Start menu and choose **Pin to taskbar**. Pin the Start menu icon, not the open window, because the window alone can't start Alfred.

## Step 8: Try it

Click the glowing orb in the middle, click **Allow** when it asks to use the microphone, and say **"Good morning, Alfred"**. Alfred reads out your day. Say **"yes"** to hear the news headlines.

Everything inside Alfred is fictional demo data. Nothing is connected to your real accounts and nothing is ever sent.

---

## From now on

- **Using Alfred:** double-click the icon.
- **Changing Alfred:** open Claude Code, choose the folder `Projects\alfred`, and ask for what you want in plain English, for example *"Rename the Airbnb workspace to Holiday Let"*. Then close Alfred and open it again. It notices the change and updates itself, which takes a minute or two.
- **Getting the latest version from GitHub:** ask Claude Code *"Get the latest version of Alfred from GitHub."*
- **Ideas and help:** read [HANDOVER.md](HANDOVER.md). It's also inside Alfred under **Handover guide**.

## Optional: the natural voice

Alfred speaks with a free built-in voice unless you give it a key for ElevenLabs, a paid service with very natural voices. Ask Claude Code:

```
Set up Alfred's natural voice: copy .env.example to .env.local and open it in Notepad for me.
```

Paste your ElevenLabs key straight after `ELEVENLABS_API_KEY=`, save the file, then close Alfred and open it again. The key stays on your laptop (`.env.local` is never uploaded to GitHub).

## If something goes wrong

| What you see | What to do |
| --- | --- |
| `node` or `npm` "is not recognised" | Node.js isn't installed, or Claude hasn't been restarted since. Do steps 2 and 3 again. |
| "running scripts is disabled on this system" | You typed `npm` into PowerShell. Let Claude Code run the command instead, or use **Command Prompt**. |
| The GitHub sign-in fails or says "not found" | Check you accepted the GitHub invitation and are signed in to the right GitHub account. |
| Alfred's box says it couldn't update | Ask Claude Code: *"Alfred won't start. Run npm run build and fix the errors."* |
| The microphone doesn't work | In Windows **Settings → Privacy & security → Microphone**, make sure microphone access is on (including for desktop apps). Then reopen Alfred and click **Allow**. |
| Anything else | Ask Claude Code, describing what you see. Alfred's logs are in `%LOCALAPPDATA%\Alfred\Project\Logs`, and Claude Code can read them. |

---

## The other way: the installer (no Claude Code)

If someone only wants to *use* Alfred, not change it, there is a normal Windows installer: `Alfred-Setup-<version>.exe`, on the repository's **Releases** page on GitHub (docs/SHIPPING.md explains how it's made).

1. Download it and double-click it. Windows may say **"Windows protected your PC"**, because the installer isn't signed by a registered company. Click **More info → Run anyway**.
2. It installs Alfred for you only (no administrator needed) and adds it to the Start menu and, if ticked, the Desktop.
3. Data is kept in `%APPDATA%\Alfred`. To add a natural-voice key, open **Alfred settings (voice key)** from the Start menu.
4. To remove it: **Settings → Apps → Installed apps → Alfred → Uninstall**. Your data stays unless you delete `%APPDATA%\Alfred` too.

The installed app and a project folder keep separate data, so use one or the other.

---

## For Claude: the commands

Claude Code on Windows runs commands in Git Bash, so these work as written (run them in the Projects folder):

```bash
node -v                          # needs v20.9 or newer (v24 LTS recommended)
git --version
git clone <GitHub link> alfred
cd alfred
npm install                      # 2 to 5 minutes
npm run check                    # type-check, lint and tests: all should pass
npm run desktop-app              # builds Alfred.exe and adds Desktop + Start menu shortcuts
```

Notes:

- If `node` isn't found right after installing it, the Claude app needs restarting, because it reads the PATH when it starts. If Node.js is missing, `winget install OpenJS.NodeJS.LTS` also works (Windows shows a permission prompt), followed by a restart of the Claude app.
- In PowerShell, `npm` can be blocked by the script execution policy. Don't change the policy; use Git Bash, Command Prompt or `npm.cmd`.
- `npm run desktop-app` compiles `%LOCALAPPDATA%\Alfred\Project\Alfred.exe` with the C# compiler built into Windows. Each launch rebuilds the project if the code has changed (`next build`), serves it on http://127.0.0.1:3210 (this computer only) and opens it in an Edge app window. Closing the window stops the server. Logs: `%LOCALAPPDATA%\Alfred\Project\Logs`.
- For a quick look without the icon: run `npm run dev` in the background and open http://localhost:3000.
- If they move the folder, run `npm run desktop-app` again.
- Then point them to `docs/HANDOVER.md` and suggest a first change. Read `CLAUDE.md` before changing anything.
