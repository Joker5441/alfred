# Demo guide: showing Alfred to Shalin

A 15–20 minute walkthrough in seven scenes. Every prompt below is tested and answered from the demo data.

## Before you start (5 minutes)

1. Double-click **Alfred** on the Desktop (it opens in its own Chrome window). Alternatively run `npm run demo` in the Alfred folder and open **http://localhost:3000** in **Chrome** (best voice support).
2. **Reset the demo data** so the scenario is fresh and dated today: **Settings → Demo data → Reset** (or `npm run reset-data` before starting). This also removes anything created during rehearsals, such as Morning News.
3. Clear old chat: open Alfred (⌘J) → bin icon.
4. Test the microphone once (Chrome will ask for permission) and turn the volume up. If you've added an ElevenLabs key, check Settings → *Voice engine* says "Natural".
5. Optional: Settings → *Read replies aloud* on, so every answer is spoken.

> The scenario adapts to the day. **Weekdays** have HMRC and UK Nuclear Agency meetings; **weekends** have a portrait shoot instead, with work meetings on Monday. Both tell a coherent story.

> **Layouts:** Alfred opens in the **minimal** layout. Tap the big circle and speak, or use "or type instead". To show the fuller dashboard, click the layout button in the top bar (or Settings → Layout). The prompts below work the same in both; in minimal, workspaces are reached via **Projects** (right) and other pages via the menu (☰).

## Scene 1: Morning briefing

1. Show the home screen: greeting, headline numbers, London Visual Diary banner, briefing, today's calendar, to-dos, *Needs your attention*.
2. Press **Read briefing aloud**.
3. Tap the big circle (or the microphone in the classic layout) and say **"Good morning, Alfred."** Alfred replies: *"Good morning, Sir. Today your schedule includes … with two tasks due today. London Visual Diary have gained 2 followers overnight. Would you like a rundown of the news?"* Say **"Yes"** and Alfred reads the latest BBC News headlines (needs internet). For the full briefing, say **"Give me the full briefing"**.
4. Ask: **"What should I prioritise?"** and **"What did I miss yesterday?"**

## Scene 2: Professional work

1. Sidebar → **HMRC**. Show the overview, milestones, meetings, stakeholders, communications, documents, risks.
2. **Tasks** tab → tick off *"Prepare slides for the requirements review"* (or add a task with **Add task**).
3. Go **Home**: the to-do list and briefing have already updated.
4. Ask Alfred: **"What are my outstanding HMRC tasks?"**

## Scene 3: London Visual Diary

1. Sidebar → **London Visual Diary** → Analytics (followers, engagement, website, enquiries; all labelled demo).
2. **Clients** tab: move an enquiry through the pipeline. **Content planner** and **Website** tabs: show the prepared packages-page change awaiting approval.
3. Ask: **"How is London Visual Diary performing?"**
4. Optional: **Inbox** → Amelia Clarke's enquiry → **Draft reply with Alfred** → **Send for approval** (clearly simulated).

## Scene 4: Airbnb

1. Sidebar → **Airbnb**: occupancy, revenue chart, upcoming guests, cleaning schedule.
2. Ask: **"When is the next Airbnb checkout?"**
3. Ask: **"Reserve the flat for next weekend."** Alfred checks availability, states the exact dates and asks for confirmation. Press **Block these dates**, then show the **Booking calendar** tab.
4. Ask: **"Mark the cleaning task as complete."** It's ticked off in the workspace and on the dashboard.
5. Optional: **"Change the weekend rate to £185"** → **Add to Approvals** → approve it on the **Approvals** page.

## Scene 5: Flat sale

1. Sidebar → **Flat Sale**: stage tracker, blockers, deadlines, documents, correspondence, checklist.
2. Ask: **"What's holding up the flat sale?"**
3. Ask: **"Create a task to follow up with the estate agent."** It lands in the Flat Sale workspace and the unified list.
4. Optional: **Approvals** → approve *Send reply to Hannah Reid*; the message shows "Replied (simulated)".

## Scene 6: New project

1. Say or type: **"Alfred, create a new project called Morning News. I want to build an automated daily news podcast."**
2. Alfred proposes a *Content creation* workspace → **Create project**. It opens straight away and appears in the sidebar.
3. Show its tasks and milestones, then the **Build with Claude Code** tab with the generated specification (copy/download).
4. Mention the builder: **Projects → New project** (4-step wizard with templates).

## Scene 7: Customisation and the future

1. **Settings → Privacy**: switch off *Include professional work*. HMRC and UK Nuclear Agency lock in the sidebar and vanish from the dashboard.
2. Ask Alfred: **"What are my outstanding HMRC tasks?"** It explains the data is excluded, rather than just hiding it.
3. Show **Integrations** cards (all *Demo data* / *Not connected*) and open *How connecting would work*.
4. Open **Handover guide** (sidebar) and explain how Shalin will keep building with Claude Code (`CLAUDE.md`, example prompts).
5. Switch professional work back on.

## If something goes off-script

- Alfred says it can't help → it's being honest; use one of the suggestion chips.
- Data looks odd after rehearsing → **Settings → Demo data → Reset**.
- The app won't load → quit Alfred from the Dock and open it again (or restart `npm run demo`). Details are in `~/Library/Logs/Alfred/server.log`.
