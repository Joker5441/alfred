/**
 * Templates offered by the New Project builder.
 *
 * A template decides which sections a new workspace shows, the starter tasks,
 * milestones and note it is created with, and the hints used to write its
 * Claude Code specification. Add a template by adding an entry here (and its
 * id to TemplateId in src/core/types.ts).
 */
import type { Priority, ProjectCategory, ProjectColor, SectionId, TemplateId } from "@/core/types";

export interface ProjectTemplate {
  id: TemplateId;
  name: string;
  description: string;
  icon: string;
  color: ProjectColor;
  category: ProjectCategory;
  defaultSections: SectionId[];
  /** Capability ideas offered as checkboxes; they feed the build specification. */
  capabilityIdeas: string[];
  starterTasks: { title: string; priority: Priority; dueInDays: number }[];
  starterMilestones: { title: string; dueInDays: number }[];
  starterNote: { title: string; body: string };
  dataModel: string[];
  integrations: string[];
}

export const SECTION_INFO: Record<SectionId, { label: string; description: string }> = {
  overview: { label: "Overview", description: "Purpose, goals and progress at a glance" },
  tasks: { label: "Tasks", description: "A to-do list that also feeds your unified task list" },
  milestones: { label: "Milestones", description: "Key dates and a simple timeline" },
  notes: { label: "Notes & ideas", description: "Free-form notes, ideas and decisions" },
  calendar: { label: "Calendar", description: "Events for this project, also shown in your calendar" },
  contacts: { label: "Contacts", description: "People involved in the project" },
  documents: { label: "Documents", description: "A tracked list of files and their status" },
  build: { label: "Build with Claude Code", description: "A generated specification for extending Alfred" },
};

export const PROJECT_TEMPLATES: Record<TemplateId, ProjectTemplate> = {
  content: {
    id: "content",
    name: "Content creation",
    description: "Plan, produce and publish content: podcasts, videos, newsletters or posts.",
    icon: "mic",
    color: "green",
    category: "personal",
    defaultSections: ["overview", "tasks", "milestones", "calendar", "notes", "build"],
    capabilityIdeas: [
      "Draft a script or outline automatically",
      "Turn written scripts into audio",
      "Keep a publishing calendar",
      "Collect sources and research notes",
      "Track audience numbers",
    ],
    starterTasks: [
      { title: "Define the audience, format and length", priority: "high", dueInDays: 3 },
      { title: "Plan the first four episodes or pieces", priority: "medium", dueInDays: 7 },
      { title: "Produce a pilot", priority: "medium", dueInDays: 14 },
      { title: "Decide on a publishing schedule", priority: "low", dueInDays: 10 },
    ],
    starterMilestones: [
      { title: "Format agreed", dueInDays: 7 },
      { title: "Pilot produced", dueInDays: 21 },
      { title: "Regular publishing starts", dueInDays: 45 },
    ],
    starterNote: {
      title: "Content ideas",
      body: "Capture ideas, angles and inspiration here.\n\n• What makes this different from what already exists?\n• Who is it for?\n• How often should it be published?",
    },
    dataModel: ["Episode or post (title, date, status, script, assets)", "Source (name, link, trust level)", "Audience metric (date, listens or views)"],
    integrations: ["A content source such as a news or RSS feed", "A text-to-speech or video tool", "A publishing platform (podcast host, YouTube, newsletter)"],
  },
  business: {
    id: "business",
    name: "Business",
    description: "Run a venture or side business: customers, offers, money and operations.",
    icon: "briefcase",
    color: "green",
    category: "business",
    defaultSections: ["overview", "tasks", "milestones", "contacts", "documents", "notes", "build"],
    capabilityIdeas: ["Track customers and enquiries", "Monitor revenue and costs", "Send reminders to follow up", "Weekly performance summary"],
    starterTasks: [
      { title: "Write a one-paragraph description of the offer", priority: "high", dueInDays: 3 },
      { title: "List the first ten potential customers", priority: "medium", dueInDays: 7 },
      { title: "Set a simple monthly target", priority: "medium", dueInDays: 7 },
    ],
    starterMilestones: [
      { title: "Offer defined", dueInDays: 7 },
      { title: "First customer", dueInDays: 30 },
    ],
    starterNote: { title: "Business notes", body: "Pricing ideas, competitors and lessons learned." },
    dataModel: ["Customer (name, contact, status)", "Deal or order (value, date, stage)", "Expense (amount, category, date)"],
    integrations: ["Email for customer conversations", "A payments or accounting tool", "Social media analytics"],
  },
  research: {
    id: "research",
    name: "Research",
    description: "Investigate a question, collect sources and reach a conclusion.",
    icon: "flask",
    color: "green",
    category: "personal",
    defaultSections: ["overview", "notes", "tasks", "documents", "milestones", "build"],
    capabilityIdeas: ["Summarise articles I save", "Keep a reading list", "Compare options in a table", "Write a final report"],
    starterTasks: [
      { title: "Write down the key question in one sentence", priority: "high", dueInDays: 2 },
      { title: "Collect five good sources", priority: "medium", dueInDays: 7 },
      { title: "Summarise findings so far", priority: "medium", dueInDays: 14 },
    ],
    starterMilestones: [
      { title: "Sources gathered", dueInDays: 10 },
      { title: "Conclusion written", dueInDays: 30 },
    ],
    starterNote: { title: "Findings", body: "Record what you learn and where it came from." },
    dataModel: ["Source (title, link, summary, rating)", "Finding (statement, evidence, confidence)"],
    integrations: ["Web search", "A notes or reading-list app"],
  },
  admin: {
    id: "admin",
    name: "Personal administration",
    description: "Keep on top of life admin: renewals, bills, appointments and paperwork.",
    icon: "clipboard",
    color: "green",
    category: "personal",
    defaultSections: ["overview", "tasks", "documents", "calendar", "notes"],
    capabilityIdeas: ["Remind me before renewals are due", "Keep important documents in one list", "Track bills and subscriptions"],
    starterTasks: [
      { title: "List upcoming renewals and their dates", priority: "medium", dueInDays: 5 },
      { title: "Gather the documents that matter", priority: "low", dueInDays: 10 },
    ],
    starterMilestones: [],
    starterNote: { title: "Admin notes", body: "Account references, reminders and useful contacts (never store passwords here)." },
    dataModel: ["Renewal (item, provider, date, cost)", "Document (name, location, expiry)"],
    integrations: ["Calendar for reminders", "Email for receipts and confirmations"],
  },
  general: {
    id: "general",
    name: "General project",
    description: "A flexible workspace with tasks, milestones and notes.",
    icon: "folder",
    color: "green",
    category: "personal",
    defaultSections: ["overview", "tasks", "milestones", "notes", "build"],
    capabilityIdeas: ["Weekly progress summary", "Reminders for upcoming milestones"],
    starterTasks: [
      { title: "Describe what 'done' looks like", priority: "high", dueInDays: 3 },
      { title: "Break the project into three first steps", priority: "medium", dueInDays: 5 },
    ],
    starterMilestones: [{ title: "First milestone", dueInDays: 14 }],
    starterNote: { title: "Notes", body: "Ideas, decisions and links for this project." },
    dataModel: ["Item (title, status, notes)"],
    integrations: [],
  },
};

export const TEMPLATE_ORDER: TemplateId[] = ["content", "business", "research", "admin", "general"];

/** Guess a sensible template from a free-text description (used by Alfred and the builder). */
export function inferTemplate(text: string): TemplateId {
  const t = text.toLowerCase();
  if (/podcast|video|youtube|newsletter|blog|content|channel|episode|news|instagram|tiktok|write|writing/.test(t)) return "content";
  if (/business|shop|store|client|customer|sell|sales|revenue|startup|company|brand|freelance/.test(t)) return "business";
  if (/research|study|investigat|learn|compare|analy|report|course/.test(t)) return "research";
  if (/admin|bills?|tax|renewal|paperwork|insurance|passport|finances|budget/.test(t)) return "admin";
  return "general";
}

/** Pick an icon that suits the project name/description. */
export function inferIcon(text: string, fallback: string): string {
  const t = text.toLowerCase();
  if (/podcast|audio/.test(t)) return "podcast";
  if (/news/.test(t)) return "newspaper";
  if (/travel|trip|holiday/.test(t)) return "plane";
  if (/fitness|gym|run|marathon|training/.test(t)) return "dumbbell";
  if (/garden|plant/.test(t)) return "leaf";
  if (/money|budget|saving|invest/.test(t)) return "piggybank";
  if (/book|reading|course|learn/.test(t)) return "book";
  if (/app|code|software|website/.test(t)) return "code";
  if (/gift|birthday|wedding|party/.test(t)) return "gift";
  return fallback;
}

/** Template starter tasks, tailored when the description mentions a podcast. */
export function starterTasksFor(templateId: TemplateId, text: string): ProjectTemplate["starterTasks"] {
  const t = text.toLowerCase();
  if (templateId === "content" && /podcast|audio|news/.test(t)) {
    return [
      { title: "Decide the episode format, length and tone", priority: "high", dueInDays: 3 },
      { title: "Shortlist trusted news sources", priority: "high", dueInDays: 5 },
      { title: "Write a sample script for one morning", priority: "medium", dueInDays: 7 },
      { title: "Choose a narration voice", priority: "medium", dueInDays: 10 },
      { title: "Decide what time episodes should be ready", priority: "low", dueInDays: 10 },
    ];
  }
  return PROJECT_TEMPLATES[templateId].starterTasks;
}
