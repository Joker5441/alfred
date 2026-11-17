# Changelog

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
