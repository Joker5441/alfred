# Shipping Alfred

How to hand Alfred over to Shalin, and what to know before ever putting it online.

## The short answer

**Put the code in a private GitHub repository, invite Shalin, and send him the link with the prompt below.** He installs it on his Windows laptop with Claude Code, which is also how he'll keep changing it. Alfred is built for exactly this: one person, one computer, a local data file, and Claude Code to develop it further.

**Don't put it on a public website yet.** Alfred has no sign-in, so anyone with the link could read and change everything and use up the voice credits. It also stores its data in a local file, which hosts such as Vercel or Netlify throw away between requests. See "If you want it online later" below.

---

## Step 1: put Alfred on GitHub (you, once)

1. On [github.com](https://github.com/new), create a **private** repository called `alfred`. Don't add a README, licence or `.gitignore` (the project already has them).
2. In the Alfred folder, connect it and upload everything, including the version tags:
   ```bash
   git remote add origin https://github.com/YOUR-USERNAME/alfred.git
   git push -u origin main --tags
   ```
3. In the repository's **Settings → Collaborators**, invite Shalin's GitHub account. He needs to accept the invitation email.

Your `.env.local` (with your ElevenLabs key), your local demo data and `node_modules` are excluded by `.gitignore`, so they never leave your computer.

## Step 2: send Shalin the link and his prompt

Shalin opens the Claude app on his Windows laptop and sends:

```
I have not used Claude Code before. I want to install this Project (https://github.com/YOUR-USERNAME/alfred). Walk me through exactly how to install the project and get it up and running
```

The README sends Claude to [INSTALL_WINDOWS.md](INSTALL_WINDOWS.md), which walks him through it. He installs Git and Node.js, opens Claude Code in a `Projects` folder, and Claude Code clones Alfred, installs it, runs the checks and puts an **Alfred** icon on his Desktop. Allow about 30 minutes.

What he needs: a Claude **Pro or Max** plan (Claude Code is included), a GitHub account, and Windows 10 or 11.

### Can Claude open the link?

Claude can only read a GitHub page it's allowed to see.

- **Private repository (recommended):** Claude's normal chat can't open a private link, so its first answer may be general rather than Alfred-specific. That still works: Claude will get him to install Git and Node.js and open Claude Code. He then sends the same prompt in **Claude Code**, which signs in to GitHub (a browser sign-in window appears) and reads the exact guide. For a smoother start, also send him the guide's own link, `https://github.com/YOUR-USERNAME/alfred/blob/main/docs/INSTALL_WINDOWS.md`, which he can open in his browser once he's signed in to GitHub.
- **Public repository:** Claude can read everything straight away. Nothing secret is in the code (keys and data stay on your Mac), but anyone could see it, including Shalin's name and the outline of his work and side businesses. Only do this if he's happy with that.

---

## The Windows installer (optional)

For someone who only wants to *use* Alfred, not change it, there is a normal installer, `Alfred-Setup-<version>.exe`. You don't build it yourself: every push to GitHub starts the **Windows installer** workflow (`.github/workflows/windows-installer.yml`). On a fresh Windows machine it builds the installer, installs Alfred, checks that it starts and answers, uninstalls it, and tests `npm run desktop-app` too. It takes about 10 minutes.

**To download it:**

- **After any push:** on GitHub, open **Actions → Windows installer →** the latest run, then **Artifacts → Alfred-Setup** (a zip with the `.exe` inside). GitHub keeps these for 90 days.
- **As a release:** push a version tag and the installer is attached to a GitHub Release (the repository's **Releases** page):
  ```bash
  git tag v1.3.0
  git push origin v1.3.0
  ```

Things to know:

- A **green tick** means every check passed on Windows. A **red cross** means something failed: open the run to see which check, and download the "logs" artifact. You can paste the error into Claude Code and ask it to fix it.
- The installer isn't code-signed (that needs a paid certificate), so Windows shows **"Windows protected your PC"** the first time. Click **More info → Run anyway**.
- It installs for the current user only (no administrator rights), keeps data in `%APPDATA%\Alfred`, and contains no API keys. Users add their own voice key from **Start menu → Alfred settings (voice key)**.
- Each run uses some of your account's free GitHub Actions minutes (Windows machines use them faster). Occasional pushes are well within the free allowance.

---

## Option B: zip file

If GitHub isn't an option, make a zip that contains the project and nothing private (**no API keys, no local data, no `node_modules`**). Run this in the Alfred folder:

```bash
git archive --format=zip --prefix=alfred/ -o ~/Desktop/Alfred.zip HEAD
```

Send it by email or Google Drive. Shalin unzips it into his `Projects` folder, opens Claude Code in the `alfred` folder, and asks: *"Set this project up following docs/INSTALL_WINDOWS.md (from step 6) and set up git for it."* A zip doesn't include the git history, and Claude can't open it from a link.

---

## Using ChatGPT to help

ChatGPT (including its Codex coding agent) reads `AGENTS.md`, which points it to `CLAUDE.md` and this file. A good prompt to start with:

```
I'm handing over a Next.js 16 app called Alfred (a demo personal assistant) to my uncle.
First read AGENTS.md, CLAUDE.md and docs/SHIPPING.md.
Help me with Step 1 of docs/SHIPPING.md: put it in a private GitHub repository and invite him.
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
