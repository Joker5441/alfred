/**
 * Alfred's domain model.
 *
 * Every screen, the assistant and the persistence layer share these types.
 * Records reference each other through stable string IDs (e.g. a Task has a
 * `projectId`, a Notification `links` to a Task or Message), so a change made
 * in one place shows up everywhere that reads the same record.
 *
 * Dates:
 *   ISODate      → "2026-10-24"               (a calendar day, local time)
 *   ISODateTime  → "2026-10-24T09:30:00.000Z" (an exact moment)
 */
import type { Command } from "./commands/schema";

export type ID = string;
export type ISODate = string;
export type ISODateTime = string;

/* ------------------------------------------------------------------ */
/* Shared                                                              */
/* ------------------------------------------------------------------ */

export type EntityKind =
  | "project"
  | "task"
  | "event"
  | "message"
  | "contact"
  | "notification"
  | "milestone"
  | "approval"
  | "booking"
  | "document"
  | "note"
  | "enquiry"
  | "post"
  | "websiteChange"
  | "risk";

/** A typed pointer to another record, used to relate records across modules. */
export interface EntityRef {
  kind: EntityKind;
  id: ID;
}

/** Colour slots for project identity. Fixed order, validated for colour-blind safety. */
export type ProjectColor =
  | "blue"
  | "orange"
  | "aqua"
  | "yellow"
  | "magenta"
  | "green"
  | "violet"
  | "red";

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

export type ProjectCategory = "professional" | "business" | "property" | "personal";

/** Which workspace UI renders the project. New specialised workspaces add a value here. */
export type WorkspaceKind =
  | "professional"
  | "photography"
  | "rental"
  | "property-sale"
  | "personal"
  | "generic";

/** Templates offered by the New Project builder (generic workspaces). */
export type TemplateId = "business" | "research" | "content" | "admin" | "general";

/** Sections a generic workspace can show. */
export type SectionId =
  | "overview"
  | "tasks"
  | "milestones"
  | "notes"
  | "calendar"
  | "contacts"
  | "documents"
  | "build";

export interface ProjectDetails {
  role?: string;
  client?: string;
  phase?: string;
  health?: "on_track" | "at_risk" | "off_track";
  startDate?: ISODate;
  endDate?: ISODate;
  summary?: string;
  objectives?: string[];
  keyFacts?: { label: string; value: string }[];
}

export interface Project {
  id: ID;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  category: ProjectCategory;
  workspace: WorkspaceKind;
  template?: TemplateId;
  sections?: SectionId[];
  /** Feature ideas captured by the builder; feeds the Claude Code specification. */
  features?: string[];
  goals?: string[];
  color: ProjectColor;
  /** Key into the icon map in src/config/icons.ts */
  icon: string;
  status: "active" | "archived";
  /** Governed by the "Include professional work" privacy settings. */
  professional: boolean;
  builtIn: boolean;
  createdAt: ISODateTime;
  details?: ProjectDetails;
  /** Generated Claude Code build specification (markdown). */
  spec?: { markdown: string; generatedAt: ISODateTime };
}

/* ------------------------------------------------------------------ */
/* Tasks, calendar, messages, contacts                                 */
/* ------------------------------------------------------------------ */

export type Priority = "urgent" | "high" | "medium" | "low";
export type TaskStatus = "todo" | "in_progress" | "waiting" | "done";
export type TaskSource = "seed" | "shalin" | "alfred" | "template";

export interface Task {
  id: ID;
  projectId: ID;
  title: string;
  notes?: string;
  priority: Priority;
  status: TaskStatus;
  dueDate?: ISODate;
  /** Optional "HH:mm" time on the due date. */
  dueTime?: string;
  createdAt: ISODateTime;
  completedAt?: ISODateTime;
  source: TaskSource;
  /** Free-form labels, e.g. "cleaning", "maintenance", "meeting-prep". */
  tags: string[];
  assignee?: string;
  links: EntityRef[];
}

export type EventKind =
  | "meeting"
  | "call"
  | "shoot"
  | "focus"
  | "appointment"
  | "personal"
  | "deadline"
  | "cleaning";

export interface CalendarEvent {
  id: ID;
  projectId: ID;
  title: string;
  kind: EventKind;
  start: ISODateTime;
  end: ISODateTime;
  allDay?: boolean;
  location?: string;
  description?: string;
  attendeeIds?: ID[];
  links: EntityRef[];
}

export type Channel = "email" | "whatsapp" | "instagram" | "airbnb" | "website";
export type MessageStatus = "unread" | "read" | "reviewed" | "replied";

export interface ThreadEntry {
  id: ID;
  from: "shalin" | "contact";
  body: string;
  at: ISODateTime;
  /** True when the "sent" reply only exists in the demo and was never delivered. */
  simulated: boolean;
}

export interface Message {
  id: ID;
  projectId: ID;
  channel: Channel;
  fromName: string;
  fromAddress: string;
  contactId?: ID;
  subject: string;
  body: string;
  receivedAt: ISODateTime;
  status: MessageStatus;
  important: boolean;
  links: EntityRef[];
  /** Alfred's pre-written reply suggestion (part of the fictional scenario). */
  suggestedReply?: string;
  draft?: { body: string; updatedAt: ISODateTime };
  thread: ThreadEntry[];
}

export interface Contact {
  id: ID;
  name: string;
  role: string;
  organisation: string;
  email?: string;
  phone?: string;
  projectIds: ID[];
  kind: "stakeholder" | "client" | "guest" | "supplier" | "professional" | "personal";
  notes?: string;
}

/* ------------------------------------------------------------------ */
/* Notifications, activity, approvals                                  */
/* ------------------------------------------------------------------ */

export type NotificationKind =
  | "email"
  | "enquiry"
  | "cleaning"
  | "sale"
  | "deadline"
  | "booking"
  | "maintenance"
  | "system";

export type NotificationAction = "review" | "draft_reply" | "resolve" | "open_project";

export interface AppNotification {
  id: ID;
  projectId: ID;
  kind: NotificationKind;
  title: string;
  body: string;
  createdAt: ISODateTime;
  severity: "info" | "attention" | "urgent";
  status: "open" | "resolved";
  resolvedAt?: ISODateTime;
  /**
   * links[0] is the notification's subject: completing or reviewing that record
   * resolves the notification. Later links are related context only.
   */
  links: EntityRef[];
  actions: NotificationAction[];
}

export type ActivityIcon =
  | "task"
  | "message"
  | "booking"
  | "approval"
  | "project"
  | "milestone"
  | "analytics"
  | "settings"
  | "alfred"
  | "website"
  | "post";

export interface ActivityItem {
  id: ID;
  projectId?: ID;
  at: ISODateTime;
  actor: "shalin" | "alfred" | "system" | "contact";
  actorName?: string;
  summary: string;
  icon: ActivityIcon;
  links: EntityRef[];
  /** Marks an entry describing an external action that was only simulated. */
  simulated?: boolean;
}

export type ApprovalKind =
  | "send_message"
  | "block_dates"
  | "change_price"
  | "publish_website"
  | "publish_post"
  | "other";

export interface Approval {
  id: ID;
  projectId: ID;
  kind: ApprovalKind;
  title: string;
  summary: string;
  details: string[];
  /** The local command that runs if Shalin approves. Never touches a real service. */
  command: Command;
  status: "pending" | "approved" | "rejected";
  requestedBy: "alfred" | "shalin";
  createdAt: ISODateTime;
  decidedAt?: ISODateTime;
  resultSummary?: string;
}

/* ------------------------------------------------------------------ */
/* Project-specific records                                            */
/* ------------------------------------------------------------------ */

export type MilestoneStatus = "done" | "in_progress" | "upcoming" | "at_risk" | "blocked";

export interface Milestone {
  id: ID;
  projectId: ID;
  title: string;
  description?: string;
  dueDate: ISODate;
  status: MilestoneStatus;
  completedAt?: ISODate;
  order: number;
}

export type DocumentStatus =
  | "not_started"
  | "draft"
  | "in_review"
  | "approved"
  | "signed"
  | "received"
  | "outstanding"
  | "sent";

export interface ProjectDocument {
  id: ID;
  projectId: ID;
  title: string;
  kind: "deliverable" | "reference" | "legal" | "report" | "form" | "certificate" | "template";
  format: "pdf" | "docx" | "xlsx" | "pptx" | "vsdx";
  status: DocumentStatus;
  owner?: string;
  updatedAt: ISODateTime;
  dueDate?: ISODate;
  version?: string;
  note?: string;
}

export interface Risk {
  id: ID;
  projectId: ID;
  type: "risk" | "issue" | "dependency";
  title: string;
  description: string;
  impact: "high" | "medium" | "low";
  likelihood?: "high" | "medium" | "low";
  owner: string;
  status: "open" | "mitigating" | "closed";
  mitigation?: string;
  raisedAt: ISODate;
}

export interface Note {
  id: ID;
  projectId: ID;
  title: string;
  body: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  pinned?: boolean;
}

export interface ChecklistItem {
  id: ID;
  projectId: ID;
  group: string;
  label: string;
  done: boolean;
  doneAt?: ISODateTime;
  order: number;
}

/* --- Short-let (Airbnb) ------------------------------------------- */

export interface PriceOverride {
  id: ID;
  /** First night the override applies to. */
  start: ISODate;
  /** Last night the override applies to (inclusive). */
  end: ISODate;
  rate: number;
  reason: string;
}

export interface Property {
  id: ID;
  projectId: ID;
  name: string;
  address: string;
  summary: string;
  bedrooms: number;
  bathrooms: number;
  maxGuests: number;
  weekdayRate: number;
  weekendRate: number;
  cleaningFee: number;
  minNights: number;
  checkInTime: string;
  checkOutTime: string;
  rating: number;
  reviewCount: number;
  priceOverrides: PriceOverride[];
}

export interface Booking {
  id: ID;
  propertyId: ID;
  projectId: ID;
  type: "guest" | "owner" | "maintenance";
  status: "confirmed" | "cancelled";
  guestName: string;
  guests: number;
  /** Arrival day. */
  checkIn: ISODate;
  /** Departure day (the night before is the last night). */
  checkOut: ISODate;
  nightlyRate?: number;
  total?: number;
  channel: "Airbnb (demo)" | "Direct (demo)" | "Owner block";
  notes?: string;
  contactId?: ID;
  createdAt: ISODateTime;
}

/* --- Photography business (London Visual Diary) -------------------- */

export interface DailyMetric {
  date: ISODate;
  followers: number;
  /** Percentage, e.g. 5.4 */
  engagementRate: number;
  profileVisits: number;
  websiteVisitors: number;
  reach: number;
  enquiries: number;
}

export type EnquiryStage = "new" | "contacted" | "booked" | "shot" | "delivered";

export interface Enquiry {
  id: ID;
  projectId: ID;
  clientName: string;
  email: string;
  source: "Instagram" | "Website" | "Referral" | "Email";
  package: string;
  value: number;
  receivedAt: ISODateTime;
  stage: EnquiryStage;
  shootDate?: ISODateTime;
  location?: string;
  notes?: string;
  messageId?: ID;
  contactId?: ID;
}

export interface ContentPost {
  id: ID;
  projectId: ID;
  title: string;
  caption: string;
  format: "Reel" | "Carousel" | "Photo" | "Story";
  status: "idea" | "draft" | "scheduled" | "published";
  scheduledFor: ISODateTime;
  location?: string;
  hashtags: string[];
  /** Two colours used to draw a placeholder thumbnail (no real photos in the demo). */
  palette: [string, string];
  performance?: { likes: number; comments: number; saves: number; reach: number };
}

export interface WebsitePage {
  id: ID;
  projectId: ID;
  path: string;
  title: string;
  visitors30d: number;
  avgTimeSec: number;
  bounceRate: number;
  enquiries30d: number;
  lastUpdated: ISODate;
  health: "good" | "needs_attention";
  suggestion?: string;
}

export interface WebsiteChange {
  id: ID;
  projectId: ID;
  pageId: ID;
  title: string;
  rationale: string;
  before: string[];
  after: string[];
  status: "draft" | "pending_approval" | "published" | "rejected";
  createdAt: ISODateTime;
  publishedAt?: ISODateTime;
}

/* ------------------------------------------------------------------ */
/* Settings & whole-app state                                          */
/* ------------------------------------------------------------------ */

export interface Settings {
  userName: string;
  /** How Alfred addresses Shalin when speaking, e.g. "Sir". */
  addressAs: string;
  assistantName: string;
  theme: "dark" | "light";
  /** "minimal": greeting + voice orb home without a sidebar. "classic": the full dashboard with sidebar. */
  uiStyle: "minimal" | "classic";
  /** Master switch: include professional (employer) work in Alfred at all. */
  includeProfessional: boolean;
  /** Per-project switch for professional projects (missing = included). */
  projectAccess: Record<ID, boolean>;
  voice: {
    /** Read Alfred's replies aloud automatically. */
    autoSpeak: boolean;
    /** Preferred browser voice name; empty = best available British voice. */
    voiceName: string;
    /** "natural" uses the server's neural voice (ElevenLabs/OpenAI) when configured; "browser" is free and offline. */
    engine: "natural" | "browser";
    rate: number;
  };
  /** "mock" = built-in rule-based demo assistant; "claude" = optional real Claude API. */
  assistantProvider: "mock" | "claude";
  /** Keep the demo scenario current by moving all dates forward each new day. */
  rollingDates: boolean;
}

export interface AlfredState {
  meta: {
    schemaVersion: number;
    /** The day the fictional scenario currently treats as "today". */
    anchorDate: ISODate;
    seededAt: ISODateTime;
    scenario: string;
  };
  settings: Settings;
  projects: Project[];
  tasks: Task[];
  events: CalendarEvent[];
  messages: Message[];
  contacts: Contact[];
  notifications: AppNotification[];
  activity: ActivityItem[];
  approvals: Approval[];
  milestones: Milestone[];
  documents: ProjectDocument[];
  risks: Risk[];
  notes: Note[];
  checklist: ChecklistItem[];
  properties: Property[];
  bookings: Booking[];
  metrics: DailyMetric[];
  enquiries: Enquiry[];
  posts: ContentPost[];
  websitePages: WebsitePage[];
  websiteChanges: WebsiteChange[];
}

/** Collections that hold arrays of records (everything except meta & settings). */
export type CollectionKey = Exclude<keyof AlfredState, "meta" | "settings">;
