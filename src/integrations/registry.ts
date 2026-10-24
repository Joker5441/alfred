/**
 * The integrations catalogue shown in Settings → Integrations.
 * Every entry is labelled honestly: "Demo data" (a mock connector feeds the
 * fictional scenario) or "Not connected". No real accounts are linked.
 */
import type { IntegrationInfo } from "./types";

const oauth = (service: string, scopes: string) => [
  `Create an app/project in the ${service} developer console and enable its API.`,
  `Add an OAuth sign-in so Shalin grants read-only access (${scopes}).`,
  "Store tokens encrypted on the server only (never in the browser).",
  "Write a connector that implements the interface below and syncs into Alfred's local data.",
  "Keep sending/changing behind Approvals, and add a 'Disconnect & delete data' button.",
];

export const INTEGRATIONS: IntegrationInfo[] = [
  {
    id: "gmail",
    name: "Gmail",
    category: "Email",
    description: "Personal and side-business email.",
    status: "demo",
    wouldEnable: ["Bring new emails into the Inbox", "Link emails to projects and tasks", "Draft replies for approval"],
    howToConnect: oauth("Google Cloud", "read email, create drafts"),
    implements: "MessageSource + OutboundGateway",
  },
  {
    id: "outlook",
    name: "Outlook / Microsoft 365",
    category: "Email",
    description: "Work email (only with employer permission).",
    status: "not_connected",
    wouldEnable: ["Bring work emails into the Inbox", "Respect the professional-work privacy switches"],
    howToConnect: [...oauth("Microsoft Entra", "Mail.Read"), "Check your employer's policy first: work accounts often forbid third-party access."],
    implements: "MessageSource",
  },
  {
    id: "google-calendar",
    name: "Google Calendar",
    category: "Calendar",
    description: "Personal calendar and photo-shoot bookings.",
    status: "demo",
    wouldEnable: ["Show real events on the dashboard and Calendar", "Answer 'what's on today?' from real data"],
    howToConnect: oauth("Google Cloud", "calendar.readonly"),
    implements: "CalendarSource",
  },
  {
    id: "microsoft-calendar",
    name: "Microsoft Calendar",
    category: "Calendar",
    description: "Work meetings (only with employer permission).",
    status: "not_connected",
    wouldEnable: ["Show work meetings alongside personal ones"],
    howToConnect: oauth("Microsoft Entra", "Calendars.Read"),
    implements: "CalendarSource",
  },
  {
    id: "instagram",
    name: "Instagram (London Visual Diary)",
    category: "Social",
    description: "Followers, reach and engagement for the business account.",
    status: "demo",
    wouldEnable: ["Real follower and engagement charts", "Content planner linked to published posts"],
    howToConnect: [
      "Convert the account to an Instagram professional (business/creator) account.",
      "Create a Meta developer app and request Instagram insights permissions.",
      "Implement the SocialAnalyticsSource interface and sync daily metrics.",
      "Publishing posts should stay behind Approvals.",
    ],
    implements: "SocialAnalyticsSource",
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    category: "Messaging",
    description: "Messages with cleaners, clients and contacts.",
    status: "demo",
    wouldEnable: ["Show WhatsApp messages in the Inbox"],
    howToConnect: [
      "Personal WhatsApp has no official API for reading chats.",
      "A WhatsApp Business account with the Cloud API could handle business messages.",
      "Any sending must stay behind Approvals.",
    ],
    implements: "MessageSource",
  },
  {
    id: "airbnb",
    name: "Airbnb",
    category: "Property",
    description: "Bookings, guest messages and pricing for the flat.",
    status: "demo",
    wouldEnable: ["Real bookings and availability", "Guest messages in the Inbox"],
    howToConnect: [
      "Airbnb's API is only available to approved partners.",
      "Practical routes: an approved channel manager, or importing the listing's iCal calendar (read-only).",
      "Price and availability changes must stay behind Approvals.",
    ],
    implements: "RentalChannel",
  },
  {
    id: "website",
    name: "londonvd.com website",
    category: "Website",
    description: "Pages, traffic and prepared improvements.",
    status: "demo",
    wouldEnable: ["Real traffic from the analytics tool", "Publish approved page changes"],
    howToConnect: [
      "Find out which platform hosts the site (e.g. Squarespace, Wix, WordPress).",
      "Connect its analytics (read-only) first.",
      "Publishing should go through the platform's API or a reviewed pull request, always after approval.",
    ],
    implements: "WebsitePublisher (to be written)",
  },
  {
    id: "claude",
    name: "Claude (Anthropic API)",
    category: "AI",
    description: "A real AI brain for Alfred, replacing the rule-based demo assistant.",
    status: "not_connected",
    wouldEnable: ["Understand any phrasing, not just the demo questions", "Use Alfred's data and actions as tools", "Draft better replies and summaries"],
    howToConnect: [
      "Create an API key in the Anthropic Console (this is paid, per use).",
      "Put it in a file called .env.local as ANTHROPIC_API_KEY=… (never commit it).",
      "Ask Claude Code to implement src/core/assistant/claude using Alfred's queries and commands as tools.",
      "Switch the provider in Settings → Alfred & voice.",
    ],
    implements: "AssistantProvider",
  },
];
